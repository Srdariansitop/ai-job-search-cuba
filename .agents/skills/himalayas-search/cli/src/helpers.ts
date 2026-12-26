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
  return (process.env.HIMALAYAS_API_URL || "https://himalayas.app/jobs/api").replace(/\/+$/, "")
}

/** Browse feed (all categories), cursor-paginated. */
export function buildFeedUrl(cursor?: string, base = apiBaseUrl()): string {
  const url = new URL(base)
  url.searchParams.set("limit", "20")
  if (cursor) url.searchParams.set("cursor", cursor)
  return url.toString()
}

/** Server-side keyword search limited to worldwide jobs; 20 per page, page-numbered (no cursor). */
export function buildSearchUrl(query: string, page: number, base = apiBaseUrl()): string {
  const url = new URL(`${base}/search`)
  url.searchParams.set("q", query.trim())
  url.searchParams.set("worldwide", "true")
  if (page > 1) url.searchParams.set("page", String(page))
  return url.toString()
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

  // Cuba itself listed among the allowed countries.
  if (restrictions.some((r) => /^\s*cuba\s*$/i.test(r))) {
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

/** Maps a --seniority value (junior, entry-level, mid, senior, ...) onto junior | mid | senior. */
export function normalizeSeniorityFilter(value: string): string | null {
  const n = normalizeToken(value).replace(/\s+/g, "")
  if (["junior", "jr", "entrylevel", "entry", "graduate", "intern", "internship"].includes(n)) return "junior"
  if (["mid", "midlevel", "middle", "intermediate"].includes(n)) return "mid"
  if (["senior", "sr", "staff", "principal", "lead"].includes(n)) return "senior"
  return n || null
}

/**
 * Extracts seniority-related tokens from a job's seniority field and/or title.
 * Returns a set like ['junior'], ['senior'], or empty array.
 */
export function extractSeniorityTokens(seniority?: string[], title?: string): string[] {
  const tokens = new Set<string>()
  if (seniority) {
    for (const s of seniority) {
      const n = normalizeSeniorityFilter(s)
      if (n === "junior" || n === "mid" || n === "senior") tokens.add(n)
    }
  }
  if (title) {
    const lower = title.toLowerCase()
    if (/\b(junior|jr\.?|entry[- ]level|graduate|trainee)\b/.test(lower)) tokens.add("junior")
    if (/\b(senior|sr\.?|staff|principal)\b/.test(lower)) tokens.add("senior")
    if (/\b(mid[- ]level|middle|mid)\b/.test(lower) && !tokens.has("junior") && !tokens.has("senior")) tokens.add("mid")
  }
  return [...tokens]
}
