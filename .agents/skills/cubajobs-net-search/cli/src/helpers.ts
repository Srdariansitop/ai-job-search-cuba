export interface CubaJobsResult {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  description: string | null
}

export interface CubaJobsJobDetail {
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  description: string | null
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
  return process.env.CUBAJOBS_NET_BASE_URL || "https://cubajobs.net"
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

export function buildCubaJobsSearchUrl(query: string | undefined, page: number, baseUrl = apiBaseUrl()): string {
  const params = new URLSearchParams()
  const trimmed = query?.trim()
  if (trimmed) params.set("search_keywords", trimmed)
  if (page > 1) params.set("cj_job_page", String(page))
  const queryString = params.toString()
  return `${baseUrl}/buscar-trabajo/${queryString ? `?${queryString}` : ""}`
}

function absoluteUrl(url: string, baseUrl: string): string {
  if (url.startsWith("http")) return url
  if (url.startsWith("/")) return `${baseUrl}${url}`
  return `${baseUrl}/${url}`
}

function parseCubaJobsAnchors(html: string, baseUrl: string): CubaJobsResult[] {
  const results: CubaJobsResult[] = []
  const seen = new Set<string>()
  const jobLinkRegex = /<a[^>]+href="([^"]*\/job\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
  let match: RegExpExecArray | null

  while ((match = jobLinkRegex.exec(html)) !== null) {
    const url = absoluteUrl(match[1], baseUrl)
    if (seen.has(url)) continue
    seen.add(url)
    const title = cleanHtml(match[2]) ?? "Job Offer"
    results.push({
      id: url,
      title,
      company: null,
      location: null,
      date: null,
      url,
      description: null,
    })
  }

  return results
}

export function parseCubaJobsCards(html: string, baseUrl = apiBaseUrl()): CubaJobsResult[] {
  const cards = extractElementsByClasses(html, "li", ["cj-feed-card"])
  if (cards.length === 0) return parseCubaJobsAnchors(html, baseUrl)

  const results: CubaJobsResult[] = []
  const seen = new Set<string>()

  for (const card of cards) {
    const link = extractElementsByClasses(card.inner, "a", ["cj-feed-card-link"])[0]
    const rawUrl =
      (link ? getAttr(link.openTag, "href") : null) ??
      matchGroup(card.inner, /<a[^>]*href="([^"]*\/job\/[^"]+)"/i)
    if (!rawUrl) continue

    const url = absoluteUrl(rawUrl, baseUrl)
    if (seen.has(url)) continue

    const title = cleanHtml(matchGroup(card.inner, /<h2[^>]*>([\s\S]*?)<\/h2>/i))
    if (!title) continue

    const company = cleanHtml(
      matchGroup(card.inner, /<p[^>]*class="[^"]*cj-feed-company[^"]*"[^>]*>([\s\S]*?)<\/p>/i),
    )
    const location = cleanHtml(extractElementByClass(card.inner, "span", "cj-feed-location"))
    const date =
      matchGroup(card.inner, /<time[^>]*datetime="([^"]+)"/i) ??
      cleanHtml(matchGroup(card.inner, /<time[^>]*>([\s\S]*?)<\/time>/i))

    seen.add(url)
    results.push({
      id: url,
      title,
      company,
      location,
      date,
      url,
      description: null,
    })
  }

  return results.length > 0 ? results : parseCubaJobsAnchors(html, baseUrl)
}

export function parseCubaJobsDetail(html: string, url: string): CubaJobsJobDetail {
  const rawTitle = matchGroup(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i)
  const title = cleanHtml(rawTitle?.replace(/<span[^>]*class="[^"]*job-type[^"]*"[^>]*>[\s\S]*?<\/span>/gi, "")) ?? "Job Offer"

  const companyBlock = extractElementByClass(html, "div", "company-info")
  const company =
    cleanHtml(matchGroup(companyBlock ?? html, /<h4[^>]*>([\s\S]*?)<\/h4>/i)) ??
    cleanHtml(matchGroup(html, /<img[^>]*class="[^"]*company_logo[^"]*"[^>]*alt="([^"]*)"/i))

  const location = cleanHtml(extractElementByClass(html, "span", "location"))
  const date =
    matchGroup(html, /<time[^>]*datetime="([^"]+)"/i) ??
    cleanHtml(matchGroup(html, /<time[^>]*>([\s\S]*?)<\/time>/i))

  const descriptionHtml =
    extractElementByClass(html, "div", "job_description") ??
    matchGroup(html, /<article[^>]*>([\s\S]*?)<\/article>/i)

  return {
    title,
    company,
    location,
    date,
    url,
    description: cleanHtml(descriptionHtml),
  }
}
