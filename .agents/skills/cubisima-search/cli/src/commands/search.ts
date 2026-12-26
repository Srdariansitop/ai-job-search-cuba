import {
  apiBaseUrl,
  buildCubisimaSearchUrl,
  hasEmptyResultsMarker,
  parseCubisimaCards,
  type CubisimaResult,
} from "../helpers.js"

export interface SearchOpts {
  query?: string
  limit: number
  /** Keep only offers dated within the last N days (undated offers are dropped). */
  jobage?: number
  format: "json" | "table" | "plain"
}

const MAX_PAGES = 10

export function isWithinJobAge(result: CubisimaResult, jobage: number | undefined, now = new Date()): boolean {
  if (jobage === undefined) return true
  if (!result.date) return false
  const cutoff = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  cutoff.setUTCDate(cutoff.getUTCDate() - jobage)
  return result.date >= cutoff.toISOString().slice(0, 10)
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  const baseUrl = apiBaseUrl()
  const results: CubisimaResult[] = []
  const seen = new Set<string>()

  for (let page = 1; page <= MAX_PAGES && results.length < opts.limit; page++) {
    const searchUrl = buildCubisimaSearchUrl(opts.query, page, baseUrl)

    let res: Response
    try {
      res = await fetch(searchUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; AIJobSearchCuba/1.0)",
          Accept: "text/html,application/xhtml+xml",
        },
      })
    } catch (e) {
      if (results.length === 0) {
        process.stderr.write(
          JSON.stringify({
            error: `Failed to connect to cubisima.com: ${e instanceof Error ? e.message : String(e)}`,
            code: "NETWORK_ERROR",
          }) + "\n",
        )
        return 1
      }
      break
    }

    if (!res.ok) {
      if (results.length === 0) {
        process.stderr.write(
          JSON.stringify({
            error: `cubisima.com returned status ${res.status}`,
            code: "HTTP_ERROR",
          }) + "\n",
        )
        return 1
      }
      break
    }

    const html = await res.text()
    const pageResults = parseCubisimaCards(html, baseUrl)
    if (pageResults.length === 0) {
      // A 200 page with no cards and no "no results" marker means the markup changed.
      if (page === 1 && !hasEmptyResultsMarker(html)) {
        process.stderr.write(
          JSON.stringify({
            error: "cubisima.com returned a page with no recognisable job cards (site markup may have changed)",
            code: "PARSE_ERROR",
            url: searchUrl,
          }) + "\n",
        )
        return 1
      }
      break
    }

    let added = 0
    for (const result of pageResults) {
      if (seen.has(result.id)) continue
      seen.add(result.id)
      added += 1
      if (!isWithinJobAge(result, opts.jobage)) continue
      results.push(result)
      if (results.length >= opts.limit) break
    }

    if (added === 0) break
  }

  if (opts.format === "json") {
    process.stdout.write(
      JSON.stringify(
        {
          meta: { count: results.length, query: opts.query ?? null, jobage: opts.jobage ?? null },
          results,
        },
        null,
        2,
      ) + "\n",
    )
  } else if (opts.format === "table") {
    process.stdout.write(`Found ${results.length} job(s) from Cubisima Empleos:\n\n`)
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
      process.stdout.write(`    Location: ${r.location ?? "Cuba"}\n`)
      if (r.date) process.stdout.write(`    Date:     ${r.date}${r.dateLabel ? ` (${r.dateLabel})` : ""}\n`)
      if (r.publicUrl) process.stdout.write(`    Page:     ${r.publicUrl}\n`)
      process.stdout.write(`    URL:      ${r.url}\n\n`)
    })
  }

  return 0
}
