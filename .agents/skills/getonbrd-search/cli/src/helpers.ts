export type RemoteModality = "fully_remote" | "remote_local" | "hybrid" | "no_remote" | string

export interface GetOnBrdResult {
  id: string
  title: string
  company: string | null
  location: string | null
  /** ISO date (YYYY-MM-DD) from published_at. */
  date: string | null
  url: string
  description: string | null
  remote_modality: RemoteModality | null
  seniority: string | null
  modality: string | null
  category: string | null
  salary: string | null
}

export interface GetOnBrdJobDetail {
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  description: string | null
  /** Countries an applicant may live in (JSON-LD applicantLocationRequirements); empty when not stated. */
  eligible_countries: string[]
  /** true/false when the offer lists eligible countries, null when it does not say. */
  cuba_eligible: boolean | null
}

export interface ElementMatch {
  openTag: string
  inner: string
  start: number
  end: number
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  nbsp: " ",
  quot: '"',
  hellip: "…",
  mdash: "—",
  ndash: "–",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
  laquo: "«",
  raquo: "»",
  aacute: "á",
  eacute: "é",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  ntilde: "ñ",
  Aacute: "Á",
  Eacute: "É",
  Iacute: "Í",
  Oacute: "Ó",
  Uacute: "Ú",
  Ntilde: "Ñ",
}

export function apiBaseUrl(): string {
  return process.env.GETONBRD_BASE_URL || "https://www.getonbrd.com"
}

function fromCodePoint(value: number): string {
  if (!Number.isFinite(value) || value < 0 || value > 0x10ffff) return ""
  try {
    return String.fromCodePoint(value)
  } catch {
    return ""
  }
}

export function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => fromCodePoint(parseInt(dec, 10)))
    .replace(/&([a-z][a-z0-9]+);/gi, (match, name: string) => NAMED_ENTITIES[name] ?? NAMED_ENTITIES[name.toLowerCase()] ?? match)
}

export function cleanHtml(html: string | null | undefined): string | null {
  if (!html) return null
  const text = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    .replace(/<br\s*[\/]?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<\/(div|h[1-6]|tr|section|article|ul|ol)>/gi, "\n")
    .replace(/<[^>]+>/g, "")

  return decodeEntities(text)
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
}

export function getAttr(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"))
  return match ? match[2] ?? match[3] ?? null : null
}

export function matchGroup(html: string, regex: RegExp): string | null {
  const match = regex.exec(html)
  return match ? match[1] ?? null : null
}

export function matchBalancedTag(html: string, contentStart: number, tagName: string): number {
  const tagRegex = new RegExp(`<\\/?${tagName}\\b[^>]*>`, "gi")
  tagRegex.lastIndex = contentStart
  let depth = 1
  let match: RegExpExecArray | null
  while ((match = tagRegex.exec(html)) !== null) {
    const raw = match[0]
    if (/^<\s*\//.test(raw)) {
      depth -= 1
    } else if (!/\/\s*>$/.test(raw)) {
      depth += 1
    }
    if (depth === 0) return match.index
  }
  return -1
}

export function extractElementsByClasses(html: string, tag: string, requiredClasses: string[]): ElementMatch[] {
  const openingRegex = new RegExp(`<${tag}\\b[^>]*>`, "gi")
  const results: ElementMatch[] = []
  let match: RegExpExecArray | null

  while ((match = openingRegex.exec(html)) !== null) {
    const openTag = match[0]
    const classValue = getAttr(openTag, "class")
    if (!classValue) continue
    const classes = classValue.split(/\s+/)
    if (!requiredClasses.every((name) => classes.includes(name))) continue

    const start = match.index + openTag.length
    const end = matchBalancedTag(html, start, tag)
    if (end === -1) continue

    results.push({
      openTag,
      inner: html.slice(start, end),
      start: match.index,
      end,
    })
    openingRegex.lastIndex = end
  }

  return results
}

export function extractElementByClass(html: string, tag: string, className: string): string | null {
  const matches = extractElementsByClasses(html, tag, [className])
  return matches.length > 0 ? matches[0].inner : null
}

const EXPAND = JSON.stringify(["company", "seniority", "modality"])

/** Public JSON search API: 1-based pages, `query` may be empty (all jobs). */
export function buildGetOnBrdApiSearchUrl(
  query: string | undefined,
  page: number,
  perPage = 50,
  baseUrl = apiBaseUrl(),
): string {
  const params = new URLSearchParams()
  params.set("query", query?.trim() ?? "")
  params.set("per_page", String(perPage))
  params.set("page", String(page))
  params.set("expand", EXPAND)
  return `${baseUrl}/api/v0/search/jobs?${params.toString()}`
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

/** Name of an expanded JSON:API relationship ({ data: { attributes: { name } } }). */
function relationName(value: unknown): string | null {
  const name = record(record(record(value).data).attributes).name
  return typeof name === "string" && name.trim() ? name.trim() : null
}

function isoFromEpochSeconds(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null
  return new Date(value * 1000).toISOString().slice(0, 10)
}

export interface GetOnBrdApiPage {
  results: GetOnBrdResult[]
  page: number
  totalPages: number | null
}

/** Maps one page of /api/v0/search/jobs into results. Throws on an unexpected payload shape. */
export function parseGetOnBrdApiPage(raw: unknown, baseUrl = apiBaseUrl()): GetOnBrdApiPage {
  const root = record(raw)
  if (!Array.isArray(root.data)) throw new Error("Get On Board API response has no data array")
  const meta = record(root.meta)
  const results: GetOnBrdResult[] = []

  for (const item of root.data) {
    const job = record(item)
    const id = typeof job.id === "string" ? job.id : null
    const a = record(job.attributes)
    const title = typeof a.title === "string" ? a.title.trim() : ""
    if (!id || !title) continue

    const publicUrl = record(job.links).public_url
    const countries = Array.isArray(a.countries) ? a.countries.filter((c): c is string => typeof c === "string") : []
    const min = typeof a.min_salary === "number" ? a.min_salary : null
    const max = typeof a.max_salary === "number" ? a.max_salary : null

    results.push({
      id,
      title,
      company: relationName(a.company),
      location: countries.length > 0 ? countries.join(", ") : null,
      date: isoFromEpochSeconds(a.published_at),
      url: typeof publicUrl === "string" ? publicUrl : `${baseUrl}/jobs/${id}`,
      description: cleanHtml(typeof a.description === "string" ? a.description : null),
      remote_modality: typeof a.remote_modality === "string" ? a.remote_modality : null,
      seniority: relationName(a.seniority),
      modality: relationName(a.modality),
      category: typeof a.category_name === "string" ? a.category_name : null,
      salary: min || max ? `${min ?? "?"} - ${max ?? "?"} USD/month` : null,
    })
  }

  return {
    results,
    page: typeof meta.page === "number" ? meta.page : 1,
    totalPages: typeof meta.total_pages === "number" ? meta.total_pages : null,
  }
}

/** Builds the public offer URL from an id/slug, a path or a full URL. */
export function buildGetOnBrdDetailUrl(input: string, baseUrl = apiBaseUrl()): string {
  const trimmed = input.trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith("/")) return `${baseUrl}${trimmed}`
  return `${baseUrl}/jobs/${trimmed}`
}

function findJobPosting(node: unknown): Record<string, unknown> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findJobPosting(child)
      if (found) return found
    }
    return null
  }
  const obj = record(node)
  if (obj["@type"] === "JobPosting") return obj
  if (obj["@graph"]) return findJobPosting(obj["@graph"])
  return null
}

/** Parses the schema.org JobPosting JSON-LD that Get On Board embeds in each offer page. */
export function parseGetOnBrdJsonLd(html: string, url: string): GetOnBrdJobDetail | null {
  const scripts = html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)
  for (const script of scripts) {
    let parsed: unknown
    try {
      parsed = JSON.parse(script[1])
    } catch {
      continue
    }
    const posting = findJobPosting(parsed)
    if (!posting) continue

    const requirements = posting.applicantLocationRequirements
    const countries = (Array.isArray(requirements) ? requirements : requirements ? [requirements] : [])
      .map((r) => record(r).name)
      .filter((n): n is string => typeof n === "string" && n.trim().length > 0)
    const remote = posting.jobLocationType === "TELECOMMUTE"
    const datePosted = typeof posting.datePosted === "string" ? posting.datePosted.slice(0, 10) : null

    return {
      title: typeof posting.title === "string" ? decodeEntities(posting.title) : "Job Offer",
      company: relationName({ data: { attributes: posting.hiringOrganization } }),
      location: countries.length > 0 ? countries.join(", ") : remote ? "Remote" : null,
      date: datePosted,
      url: typeof posting.url === "string" ? posting.url : url,
      description: cleanHtml(typeof posting.description === "string" ? posting.description : null),
      eligible_countries: countries,
      cuba_eligible: countries.length > 0 ? countries.some((c) => /^cuba$/i.test(c.trim())) : null,
    }
  }
  return null
}

export function parseGetOnBrdDetail(html: string, url: string): GetOnBrdJobDetail {
  const fromLd = parseGetOnBrdJsonLd(html, url)
  if (fromLd) return fromLd

  // Fallback: plain HTML (older pages without JSON-LD).
  const title = cleanHtml(matchGroup(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i)) ?? "Job Offer"
  const date = cleanHtml(matchGroup(html, /<time[^>]*>([\s\S]*?)<\/time>/i))
  const descriptionHtml =
    extractElementByClass(html, "div", "job-description") ??
    extractElementByClass(html, "div", "content-body") ??
    matchGroup(html, /<article[^>]*>([\s\S]*?)<\/article>/i)

  return {
    title,
    company: null,
    location: null,
    date,
    url,
    description: cleanHtml(descriptionHtml),
    eligible_countries: [],
    cuba_eligible: null,
  }
}
