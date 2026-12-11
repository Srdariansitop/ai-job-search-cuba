export interface GetOnBrdResult {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  description: string | null
}

export interface GetOnBrdJobDetail {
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

export function buildGetOnBrdSearchUrl(query: string | undefined, page: number, baseUrl = apiBaseUrl()): string {
  const params = new URLSearchParams()
  params.set("utf8", "✓")
  const trimmed = query?.trim()
  if (trimmed) params.set("q", trimmed)
  if (page > 1) params.set("page", String(page))
  return `${baseUrl}/jobs?${params.toString()}`
}

function absoluteUrl(url: string, baseUrl: string): string {
  if (url.startsWith("http")) return url
  if (url.startsWith("/")) return `${baseUrl}${url}`
  return `${baseUrl}/${url}`
}

function parseGetOnBrdAnchors(html: string, baseUrl: string): GetOnBrdResult[] {
  const results: GetOnBrdResult[] = []
  const seen = new Set<string>()
  const jobLinkRegex = /<a[^>]+href="([^"]*\/jobs\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
  let match: RegExpExecArray | null

  while ((match = jobLinkRegex.exec(html)) !== null) {
    const rawPath = match[1]
    if (rawPath.endsWith("/jobs") || rawPath === "/jobs") continue
    const url = absoluteUrl(rawPath, baseUrl)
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

export function parseGetOnBrdCards(html: string, baseUrl = apiBaseUrl()): GetOnBrdResult[] {
  // Get On Board often uses job cards with class containing "job" or link cards
  const cards = extractElementsByClasses(html, "div", ["job-item"]) ?? extractElementsByClasses(html, "article", ["job"])
  if (cards.length === 0) return parseGetOnBrdAnchors(html, baseUrl)

  const results: GetOnBrdResult[] = []
  const seen = new Set<string>()

  for (const card of cards) {
    const rawUrl = matchGroup(card.inner, /<a[^>]*href="([^"]*\/jobs\/[^"]+)"/i)
    if (!rawUrl) continue
    const url = absoluteUrl(rawUrl, baseUrl)
    if (seen.has(url)) continue

    const title = cleanHtml(matchGroup(card.inner, /<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i) ?? matchGroup(card.inner, /<a[^>]*>([\s\S]*?)<\/a>/i))
    if (!title) continue

    const company = cleanHtml(matchGroup(card.inner, /<span[^>]*class="[^"]*company[^"]*"[^>]*>([\s\S]*?)<\/span>/i) ?? matchGroup(card.inner, /<p[^>]*class="[^"]*company[^"]*"[^>]*>([\s\S]*?)<\/p>/i))
    const location = cleanHtml(matchGroup(card.inner, /<span[^>]*class="[^"]*location[^"]*"[^>]*>([\s\S]*?)<\/span>/i))
    const date = cleanHtml(matchGroup(card.inner, /<time[^>]*>([\s\S]*?)<\/time>/i))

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

  return results.length > 0 ? results : parseGetOnBrdAnchors(html, baseUrl)
}

export function parseGetOnBrdDetail(html: string, url: string): GetOnBrdJobDetail {
  const title = cleanHtml(matchGroup(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i)) ?? "Job Offer"
  const company = cleanHtml(matchGroup(html, /<h2[^>]*class="[^"]*company[^"]*"[^>]*>([\s\S]*?)<\/h2>/i) ?? matchGroup(html, /<div[^>]*class="[^"]*company-name[^"]*"[^>]*>([\s\S]*?)<\/div>/i))
  const location = cleanHtml(matchGroup(html, /<span[^>]*class="[^"]*location[^"]*"[^>]*>([\s\S]*?)<\/span>/i))
  const date = cleanHtml(matchGroup(html, /<time[^>]*>([\s\S]*?)<\/time>/i))

  const descriptionHtml =
    extractElementByClass(html, "div", "job-description") ??
    extractElementByClass(html, "div", "content-body") ??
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
