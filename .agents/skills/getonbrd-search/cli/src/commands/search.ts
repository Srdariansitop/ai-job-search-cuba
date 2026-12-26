import { apiBaseUrl, buildGetOnBrdApiSearchUrl, parseGetOnBrdApiPage, type GetOnBrdResult } from "../helpers.js"

export interface SearchOpts {
  query?: string
  limit: number
  /** Only offers published within the last N days. */
  jobage?: number
  /** Keep remote_local / hybrid / on-site offers too (default: fully_remote only). */
  anyModality?: boolean
  format: "json" | "table" | "plain"
}

const MAX_PAGES = 10
const PER_PAGE = 50

export function keepResult(result: GetOnBrdResult, opts: Pick<SearchOpts, "jobage" | "anyModality">, now = new Date()): boolean {
  // remote_local = remote but only from the company's country (e.g. "Chile remoto local").
  if (!opts.anyModality && result.remote_modality !== "fully_remote") return false
  if (opts.jobage !== undefined) {
    if (!result.date) return false
    const cutoff = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    cutoff.setUTCDate(cutoff.getUTCDate() - opts.jobage)
    if (result.date < cutoff.toISOString().slice(0, 10)) return false
  }
  return true
}

function fail(error: string, code: string): number {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
  return 1
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  const baseUrl = apiBaseUrl()
  const results: GetOnBrdResult[] = []
  const seen = new Set<string>()
  let fetched = 0

  for (let page = 1; page <= MAX_PAGES && results.length < opts.limit; page++) {
    const searchUrl = buildGetOnBrdApiSearchUrl(opts.query, page, PER_PAGE, baseUrl)

    let res: Response
    try {
      res = await fetch(searchUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; AIJobSearchCuba/1.0)",
          Accept: "application/json",
        },
      })
    } catch (e) {
      if (results.length === 0) {
        return fail(`Failed to connect to getonbrd.com: ${e instanceof Error ? e.message : String(e)}`, "NETWORK_ERROR")
      }
      break
    }

    if (!res.ok) {
      if (results.length === 0) return fail(`getonbrd.com API returned status ${res.status}`, "HTTP_ERROR")
      break
    }

    let parsed
    try {
      parsed = parseGetOnBrdApiPage(await res.json(), baseUrl)
    } catch (e) {
      return fail(
        `Unexpected Get On Board API response (${e instanceof Error ? e.message : String(e)})`,
        "PARSE_ERROR",
      )
    }

    // The unfiltered listing is never empty: an empty first page means the API changed.
    if (page === 1 && parsed.results.length === 0 && !opts.query?.trim()) {
      return fail("Get On Board API returned no jobs for an unfiltered search", "PARSE_ERROR")
    }

    fetched += parsed.results.length
    for (const result of parsed.results) {
      if (seen.has(result.id)) continue
      seen.add(result.id)
      if (!keepResult(result, opts)) continue
      results.push(result)
      if (results.length >= opts.limit) break
    }

    if (parsed.results.length === 0) break
    if (parsed.totalPages !== null && page >= parsed.totalPages) break
  }

  if (opts.format === "json") {
    process.stdout.write(
      JSON.stringify(
        {
          meta: {
            count: results.length,
            fetched,
            query: opts.query ?? null,
            jobage: opts.jobage ?? null,
            filter: opts.anyModality ? "any modality" : "fully_remote only",
          },
          results,
        },
        null,
        2,
      ) + "\n",
    )
  } else if (opts.format === "table") {
    process.stdout.write(`Found ${results.length} job(s) from getonbrd.com:\n\n`)
    process.stdout.write(`#   | Title                                    | Company                        | Location                 | Date       | URL\n`)
    process.stdout.write(`----|------------------------------------------|--------------------------------|--------------------------|------------|-------------------------------------------\n`)
    results.forEach((r, idx) => {
      const num = String(idx + 1).padEnd(3)
      const title = r.title.slice(0, 40).padEnd(40)
      const company = (r.company ?? "").slice(0, 30).padEnd(30)
      const loc = (r.location ?? "").slice(0, 24).padEnd(24)
      const date = (r.date ?? "").slice(0, 10).padEnd(10)
      process.stdout.write(`${num} | ${title} | ${company} | ${loc} | ${date} | ${r.url}\n`)
    })
  } else {
    results.forEach((r, idx) => {
      process.stdout.write(`[${idx + 1}] ${r.title}\n`)
      if (r.company) process.stdout.write(`    Company:  ${r.company}\n`)
      process.stdout.write(`    Location: ${r.location ?? "Remote / Latin America"}\n`)
      if (r.date) process.stdout.write(`    Date:     ${r.date}\n`)
      if (r.seniority) process.stdout.write(`    Level:    ${r.seniority}\n`)
      if (r.remote_modality) process.stdout.write(`    Remote:   ${r.remote_modality}\n`)
      if (r.salary) process.stdout.write(`    Salary:   ${r.salary}\n`)
      process.stdout.write(`    URL:      ${r.url}\n\n`)
    })
  }

  return 0
}
