export const REQUEST_TIMEOUT_MS = 15_000

export class CliError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message)
    this.name = "CliError"
  }
}

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

export function decodeEntities(value: string): string {
  const NAMED_ENTITIES: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    aacute: "á",
    eacute: "é",
    iacute: "í",
    oacute: "ó",
    uacute: "ú",
    ntilde: "ñ",
    aacute: "á",
    eacute: "é",
    iacute: "í",
    oacute: "ó",
    uacute: "ú",
    ntilde: "ñ",
    laquo: "«",
    raquo: "»",
    mdash: "—",
    ndash: "–",
    hellip: "…",
    iexcl: "¡",
    iquest: "¿",
  }
  return value.replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]+);/gi, (match, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = Number.parseInt(entity.slice(2), 16)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    return NAMED_ENTITIES[entity] ?? NAMED_ENTITIES[entity.toLowerCase()] ?? match
  })
}

export function stripHtml(value: string): string {
  return decodeEntities(
    value
      .replace(/<br\s*[\/]?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  ).trim()
}

export interface TelegramPost {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  description: string
  salary: string | null
  tags: string[]
  employment_type: string | null
}

/** True when the HTML is a t.me/s/ channel preview containing at least one message. */
export function hasPublicPreview(html: string): boolean {
  return /class="[^"]*\btgme_widget_message\b/.test(html)
}

export async function fetchTelegramChannel(channel: string): Promise<string> {
  const cleanChannel = channel.replace(/^@/, "").trim()
  const url = `https://t.me/s/${cleanChannel}`
  
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; AIJobSearchCuba/1.0; TelegramChannelSearch)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: controller.signal,
      redirect: "manual",
    })
    clearTimeout(timeoutId)
    // t.me/s/<name> redirects to t.me/<name> when the chat has no public web preview
    // (private channels and most groups). Fail loudly instead of returning 0 posts.
    if (res.status >= 300 && res.status < 400) {
      throw new CliError(
        `Telegram chat "${cleanChannel}" has no public web preview (t.me/s/${cleanChannel} redirects to ${res.headers.get("location") ?? "t.me"}); it is probably a group or a private channel`,
        "NO_PUBLIC_PREVIEW",
      )
    }
    if (!res.ok) {
      throw new CliError(`Telegram channel "${cleanChannel}" returned status ${res.status}`, "HTTP_ERROR")
    }
    const html = await res.text()
    if (!hasPublicPreview(html)) {
      throw new CliError(
        `Telegram chat "${cleanChannel}" returned a page without any channel messages (no public web preview, or the markup changed)`,
        "NO_PUBLIC_PREVIEW",
      )
    }
    return html
  } catch (e) {
    clearTimeout(timeoutId)
    if (e instanceof CliError) throw e
    throw new CliError(`Failed to fetch Telegram channel: ${e instanceof Error ? e.message : String(e)}`, "NETWORK_ERROR")
  }
}

export function parseTelegramPosts(html: string, channel: string): TelegramPost[] {
  const cleanChannel = channel.replace(/^@/, "").trim()
  const posts: TelegramPost[] = []

  // Simple and robust regex parser for Telegram web widget messages (.tgme_widget_message)
  // Each message has data-post="channel/id", datetime="..." in time tag, and text in .tgme_widget_message_text
  const messageRegex = /<div[^>]*class="[^"]*tgme_widget_message[^"]*"[^>]*data-post="([^"]+)"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/g
  
  // Alternative simpler block matcher if the above nesting varies:
  // We can split by data-post=
  const parts = html.split('data-post="')
  for (let i = 1; i < parts.length; i++) {
    const part = parts[i]
    const postMatch = part.match(/^([^"]+)"/)
    if (!postMatch) continue
    const postId = postMatch[1] // e.g. "CuCodersJobs/123"

    // Extract datetime
    const timeMatch = part.match(/<time[^>]*datetime="([^"]+)"/)
    let dateStr: string | null = null
    if (timeMatch) {
      dateStr = timeMatch[1].split("T")[0] // YYYY-MM-DD
    }

    // Extract message text
    const textMatch = part.match(/<div[^>]*class="[^"]*tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/)
    let rawText = textMatch ? textMatch[1] : ""
    let description = stripHtml(rawText)

    if (!description) continue

    // Generate title (first line or first 60 chars)
    const firstLine = description.split("\n")[0].trim()
    const title = firstLine.length > 70 ? firstLine.slice(0, 67) + "..." : (firstLine || "Oferta en Telegram")

    const url = `https://t.me/${postId}`

    posts.push({
      id: postId,
      title,
      company: null,
      location: null,
      date: dateStr,
      url,
      description,
      salary: null,
      tags: [cleanChannel],
      employment_type: null,
    })
  }

  // Deduplicate by postId
  const seen = new Set<string>()
  return posts.filter(p => {
    if (seen.has(p.id)) return false
    seen.add(p.id)
    return true
  })
}
