export interface CubisimaResult {
  id: string
  title: string
  company: string | null
  location: string | null
  /** ISO date (YYYY-MM-DD) derived from the relative label. */
  date: string | null
  /** Original relative label shown by Cubisima, e.g. "Ayer", "Hace 2 días". */
  dateLabel: string | null
  /** JSON detail API URL (stable id used by `detail` and for dedup). */
  url: string
  /** Human-readable offer page. */
  publicUrl: string | null
  description: string | null
}

export interface CubisimaJobDetail {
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
  return process.env.CUBISIMA_BASE_URL || "https://www.cubisima.com"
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

export function buildCubisimaSearchUrl(query: string | undefined, page: number, baseUrl = apiBaseUrl()): string {
  const trimmed = query?.trim()
  const base = trimmed
    ? `${baseUrl}/empleos/ofertas/${encodeURIComponent(trimmed.replace(/\s+/g, "_"))}/`
    : `${baseUrl}/empleos/ofertas/`
  return page > 1 ? `${base}${base.includes("?") ? "&" : "?"}page=${page}` : base
}

export function extractGuid(input: string): string | null {
  const trimmed = input.trim()
  if (/^[^/\s]+!\d+$/.test(trimmed)) return trimmed

  try {
    const url = new URL(trimmed)
    const apiMatch = url.pathname.match(/\/empleo-api\/([^/]+)\/?$/)
    if (apiMatch) return decodeURIComponent(apiMatch[1])
    const last = decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() ?? "")
    if (/!\d+$/.test(last)) return last
  } catch {
    const match = trimmed.match(/([^/\s]+!\d+)\/?$/)
    if (match) return match[1]
  }

  return null
}

/**
 * Convert Cubisima's relative date labels ("Hoy", "Ayer", "Hace 3 días",
 * "Hace 2 semanas", ...) into an ISO date (YYYY-MM-DD). Returns null when the
 * label is not recognised.
 */
export function relativeDateToIso(label: string | null | undefined, now = new Date()): string | null {
  if (!label) return null
  const text = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
  if (!text) return null

  const iso = text.match(/(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`

  let days: number | null = null
  if (/^hoy\b/.test(text) || /\b(segundo|minuto|hora)s?\b/.test(text)) days = 0
  else if (/^ayer\b/.test(text)) days = 1
  else {
    const match = text.match(/hace\s+(\d+|un|una)\s+(dia|semana|mes|ano)(?:s|es)?\b/)
    if (match) {
      const n = /^\d+$/.test(match[1]) ? parseInt(match[1], 10) : 1
      const unit = match[2]
      days = unit === "dia" ? n : unit === "semana" ? n * 7 : unit === "mes" ? n * 30 : n * 365
    }
  }
  if (days === null) return null

  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

/** True when the listing page renders Cubisima's explicit "no results" state. */
export function hasEmptyResultsMarker(html: string): boolean {
  return /class="[^"]*\bc26-emp-empty\b/.test(html)
}

export function parseCubisimaCards(html: string, baseUrl = apiBaseUrl(), now = new Date()): CubisimaResult[] {
  const cards = extractElementsByClasses(html, "li", ["c26-emp-card"])
  const results: CubisimaResult[] = []
  const seen = new Set<string>()

  for (const card of cards) {
    const guid = getAttr(card.openTag, "id") ?? getAttr(card.openTag, "data-key")
    if (!guid || seen.has(guid)) continue

    const title = cleanHtml(matchGroup(card.inner, /<strong[^>]*class="[^"]*c26-emp-card-title[^"]*"[^>]*>([\s\S]*?)<\/strong>/i))
    if (!title) continue

    const lines = extractElementsByClasses(card.inner, "span", ["c26-emp-card-line"]).map((line) => line.inner)
    const companyLine = lines.find((line) => /<b\b/i.test(line))
    const company = companyLine ? cleanHtml(matchGroup(companyLine, /<b\b[^>]*>([\s\S]*?)<\/b>/i)) : null
    const locationLine = lines.find((line) => line !== companyLine)
    const location = locationLine ? cleanHtml(locationLine) : null

    const when = extractElementByClass(card.inner, "span", "c26-emp-card-when")
    const dateLabel = when
      ? cleanHtml(when.replace(/<span[^>]*c26-emp-sr[^>]*>[\s\S]*$/i, ""))?.replace(/[·\s]+$/, "").trim() || null
      : null

    const href = matchGroup(card.inner, /<a[^>]*class="[^"]*c26-emp-card-link[^"]*"[^>]*href="([^"]+)"/i)
      ?? matchGroup(card.inner, /<a[^>]*href="([^"]+)"[^>]*class="[^"]*c26-emp-card-link/i)
    const publicUrl = href ? new URL(decodeEntities(href), baseUrl).toString() : null

    seen.add(guid)
    results.push({
      id: guid,
      title,
      company,
      location,
      date: relativeDateToIso(dateLabel, now),
      dateLabel,
      url: `${baseUrl}/empleos/empleo-api/${guid}`,
      publicUrl,
      description: null,
    })
  }

  return results
}

function textValue(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed && trimmed !== "-" ? trimmed : null
}

function locationValue(value: unknown): string | null {
  const text = textValue(value)
  if (!text || /^cualquier municipio$/i.test(text) || /^en (cualquier|qualquier) provincia$/i.test(text)) return null
  return text
}

export function parseCubisimaJob(raw: unknown, url: string): CubisimaJobDetail {
  const wrapper = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  const data = wrapper.data && typeof wrapper.data === "object" ? (wrapper.data as Record<string, unknown>) : wrapper

  const title = textValue(data.Plaza) ?? textValue(data.Titulo) ?? "Cubisima Offer"
  const company = textValue(data.CodigoEntidad)
  const locationParts = [locationValue(data.CodigoEmpleoMunicipio), locationValue(data.CodigoEmpleoProvincia)].filter(
    (part): part is string => Boolean(part),
  )
  const location = locationParts.length > 0 ? locationParts.join(", ") : textValue(data.EntidadDireccion)
  const date = textValue(data.Fecha)

  const sections: string[] = []
  const details = textValue(data.Detalles) ?? textValue(data.Observaciones)
  if (details) sections.push(details)

  const requirements = textValue(data.Requisitos)
  if (requirements) sections.push(`Requisitos:\n${requirements}`)

  const experience = textValue(data.Experiencia)
  if (experience) sections.push(`Experiencia:\n${experience}`)

  const salary = textValue(data.SalarioText)
  if (salary) sections.push(`Salario: ${salary}`)

  const schedule = textValue(data.Horario)
  if (schedule) sections.push(`Horario: ${schedule}`)

  const workday = textValue(data.JornadaLaboral)
  if (workday) sections.push(`Jornada: ${workday}`)

  const category = textValue(data.CodigoCategoria) ?? textValue(data.Categoria)
  if (category) sections.push(`Categoría: ${category}`)

  const contact = [
    textValue(data.Contacto),
    textValue(data.Correo),
    textValue(data.Telefono),
    textValue(data.Movil),
    textValue(data.DireccionContacto),
  ].filter((part): part is string => Boolean(part))
  if (contact.length > 0) sections.push(`Contacto:\n${contact.join("\n")}`)

  return {
    title,
    company,
    location,
    date,
    url,
    description: sections.length > 0 ? cleanHtml(sections.join("\n\n")) : null,
  }
}
