export interface HimalayasJob {
  title: string
  excerpt?: string
  companyName: string
  companySlug?: string
  companyLogo?: string
  employmentType?: string
  minSalary?: number | null
  maxSalary?: number | null
  salaryPeriod?: string
  seniority?: string[]
  currency?: string | null
  locationRestrictions?: string[]
  timezoneRestrictions?: number[]
  categories?: string[]
  parentCategories?: string[]
  description?: string
  pubDate?: number
  expiryDate?: number
  applicationLink?: string
  guid?: string
}

export function apiBaseUrl(): string {
  return process.env.HIMALAYAS_API_URL || "https://himalayas.app/jobs/api"
}

/**
 * Checks if a Himalayas job posting is 100% remote and compatible with Cuba
 * (i.e., does not require physical presence or residency in a specific restricted country/region
 * outside Cuba, permitting worldwide/global/unrestricted remote work).
 */
export function isCubaCompatibleRemote(job: HimalayasJob): boolean {
  const restrictions = job.locationRestrictions ?? []

  // If no location restrictions are specified, it's worldwide/global remote.
  if (restrictions.length === 0) {
    return true
  }

  // Check if any restriction explicitly indicates worldwide or global remote.
  const isWorldwide = restrictions.some((r) =>
    /worldwide|global|anywhere|remote|latin america|latam|anywhere in the world/i.test(r)
  )

  if (isWorldwide) {
    return true
  }

  // If restrictions list specific countries (e.g. United States, Spain, Philippines, Germany),
  // it excludes Cuba unless worldwide is allowed.
  return false
}

/**
 * Normalizes a text string for matching: lowercase, strips accents,
 * removes non-alphanumeric characters (except spaces), collapses whitespace.
 */
export function normalizeToken(s: string): string {
  if (!s) return ''
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mn}/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
}

/**
 * Extracts seniority-related tokens from a job's seniority field and/or title.
 * Returns a set like ['junior'], ['senior'], or empty array.
 */
export function extractSeniorityTokens(seniority?: string[], title?: string): string[] {
  const tokens = new Set<string>()
  const checkSeniority = (s: string) => {
    const n = normalizeToken(s)
    if (n === 'junior' || n === 'jr' || n === 'entry-level' || n === 'entry level' || n === 'graduate') tokens.add('junior')
    if (n === 'senior' || n === 'staff' || n === 'principal') tokens.add('senior')
    if (n === 'mid-level' || n === 'middle') tokens.add('mid')
  }
  if (seniority) seniority.forEach(checkSeniority)
  if (title) {
    const lower = title.toLowerCase()
    if (/\\b(junior|jr)\\b/.test(lower)) tokens.add('junior')
    if (/\\b(senior|staff)\\b/.test(lower)) tokens.add('senior')
    if (/\\b(mid-level|middle)\\b/.test(lower) && !tokens.has('junior') && !tokens.has('senior')) tokens.add('mid')
  }
  return [...tokens]
}