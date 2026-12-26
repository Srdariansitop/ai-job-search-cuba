import { fetchTelegramChannel, parseTelegramPosts, type TelegramPost } from "../helpers.js"

export interface SearchOpts {
  channel: string
  query?: string
  limit: number
  jobage: number
  format: "json" | "table" | "plain"
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

function matchesQuery(post: TelegramPost, query: string | undefined): boolean {
  const terms = normalizeText(query ?? "")
    .split(/\s+/)
    .filter(Boolean)
  if (terms.length === 0) return true
  const haystack = normalizeText(`${post.title} ${post.description}`)
  return terms.every((term) => haystack.includes(term))
}

function isWithinDays(dateStr: string | null, days: number): boolean {
  if (!dateStr) return true // if date is unknown, include it (like BuscoPincha)
  const pubDate = new Date(dateStr).getTime()
  if (Number.isNaN(pubDate)) return true
  const diffDays = (Date.now() - pubDate) / (1000 * 60 * 60 * 24)
  return diffDays <= days
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  const html = await fetchTelegramChannel(opts.channel)
  const posts = parseTelegramPosts(html, opts.channel)

  const filtered = posts.filter((post) => {
    if (!isWithinDays(post.date, opts.jobage)) return false
    if (!matchesQuery(post, opts.query)) return false
    return true
  })
    // t.me/s/ lists posts oldest-first; return newest-first so --limit keeps the latest.
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    .slice(0, opts.limit)

  if (opts.format === "json") {
    process.stdout.write(
      JSON.stringify(
        {
          meta: {
            count: filtered.length,
            channel: opts.channel,
            total: posts.length,
            fetched: posts.length,
          },
          results: filtered,
        },
        null,
        2,
      ) + "\n",
    )
  } else if (opts.format === "table") {
    process.stdout.write(`Found ${filtered.length} post(s) in Telegram channel @${opts.channel}:\n\n`)
    process.stdout.write(`#   | Date       | Title                                    | URL\n`)
    process.stdout.write(`----|------------|------------------------------------------|-------------------------------------------\n`)
    filtered.forEach((r, idx) => {
      const num = String(idx + 1).padEnd(3)
      const date = (r.date ?? "Unknown").padEnd(10)
      const title = (r.title ?? "").slice(0, 40).padEnd(40)
      const url = r.url ?? ""
      process.stdout.write(`${num} | ${date} | ${title} | ${url}\n`)
    })
  } else {
    filtered.forEach((r, idx) => {
      process.stdout.write(`[${idx + 1}] ${r.title}\n`)
      process.stdout.write(`    Date: ${r.date ?? "Unknown"}\n`)
      process.stdout.write(`    URL:  ${r.url}\n`)
      process.stdout.write(`    Text: ${r.description.replace(/\n/g, " ")}\n\n`)
    })
  }

  return 0
}
