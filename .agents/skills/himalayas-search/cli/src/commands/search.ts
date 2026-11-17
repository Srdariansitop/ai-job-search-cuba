import { apiBaseUrl, isCubaCompatibleRemote, normalizeToken, extractSeniorityTokens, type HimalayasJob } from "../helpers.js"

export interface SearchOpts {
  query?: string
  jobage: number
  limit: number
  format: "json" | "table" | "plain"
  seniority?: string[]
  pages?: number
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  const maxPages = opts.pages ?? 20
  const url = new URL(apiBaseUrl())
  url.searchParams.set("limit", "20")

  // Seniority filter tokens (from --seniority flag; empty set = no filter)
  const seniorityFilter = opts.seniority
    ? new Set(opts.seniority.map(s => normalizeToken(s)))
    : new Set()

  let cursor: string | undefined
  let pagesFetched = 0
  let allFiltered: HimalayasJob[] = []

  // Fetch up to maxPages pages of 20 jobs each using cursor pagination
  while (pagesFetched < maxPages) {
    const pageUrl = cursor
      ? new URL(apiBaseUrl() + (apiBaseUrl().includes("?") ? "&" : "?") + "cursor=" + cursor)
      : new URL(apiBaseUrl())
    pageUrl.searchParams.set("limit", "20")

    let res: Response
    try {
      res = await fetch(pageUrl.toString(), {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; AIJobSearchCuba/1.0)",
          Accept: "application/json",
        },
      })
    } catch (e) {
      process.stderr.write(
        JSON.stringify({
          error: `Failed to connect to Himalayas API: ${e instanceof Error ? e.message : String(e)}`,
          code: "NETWORK_ERROR",
        }) + "\n",
      )
      return 1
    }

    if (!res.ok) {
      process.stderr.write(
        JSON.stringify({
          error: `Himalayas API returned status ${res.status} ${res.statusText}`,
          code: "HTTP_ERROR",
        }) + "\n",
      )
      return 1
    }

    let data: { jobs?: HimalayasJob[]; totalCount?: number; nextCursor?: string }
    try {
      data = await res.json()
    } catch (e) {
      process.stderr.write(
        JSON.stringify({
          error: `Failed to parse Himalayas API JSON response: ${e instanceof Error ? e.message : String(e)}`,
          code: "PARSE_ERROR",
        }) + "\n",
      )
      return 1
    }

    const rawJobs = data.jobs ?? []
    const now = Date.now()
    const maxAgeMs = opts.jobage * 24 * 60 * 60 * 1000

    for (const job of rawJobs) {
      // 1. Must be Cuba compatible & remote
      if (!isCubaCompatibleRemote(job)) {
        continue
      }

      // 2. Job age check if pubDate exists
      if (job.pubDate && now - job.pubDate * 1000 > maxAgeMs) {
        continue
      }

      // 3. Seniority filter
      if (seniorityFilter.size > 0) {
        const jobSeniority = extractSeniorityTokens(job.seniority, job.title)
        const hasMatch = [...seniorityFilter].some(f => jobSeniority.includes(f))
        if (!hasMatch) {
          continue
        }
      }

      // 4. Local query token matching (if query provided)
      if (opts.query) {
        const qTokens = opts.query.toLowerCase().split(/\s+/).map(normalizeToken).filter(t => t.length >= 2)
        if (qTokens.length > 0) {
          const jobText = `${job.title} ${job.companyName} ${job.description || ''}`.toLowerCase()
          const normalized = normalizeToken(jobText)
          const anyMatch = qTokens.some(t => normalized.includes(t))
          if (!anyMatch) {
            continue
          }
        }
      }

      allFiltered.push(job)
      if (allFiltered.length >= opts.limit) {
        pagesFetched = maxPages // signal to exit outer loop
        break
      }
    }

    // If we've collected enough results, stop pagination
    if (allFiltered.length >= opts.limit) {
      pagesFetched = maxPages
      break
    }

    pagesFetched++

    // Continue paginating if we have a next cursor and haven't hit the page limit
    if (!data.nextCursor || pagesFetched >= maxPages) {
      break
    }
    cursor = data.nextCursor
  }

  // Map results (cap at limit)
  const results = allFiltered.slice(0, opts.limit).map((j) => {
    // Use guid or applicationLink or construct a slug/id
    const id = j.guid ?? j.applicationLink ?? j.title
    return {
      id,
      title: j.title,
      company: j.companyName,
      location: j.locationRestrictions?.length ? j.locationRestrictions.join(", ") : "Worldwide",
      date: j.pubDate ? new Date(j.pubDate * 1000).toISOString().split("T")[0] : null,
      url: j.applicationLink ?? j.guid,
      employment_type: j.employmentType ?? null,
      salary: j.minSalary ? `${j.minSalary} - ${j.maxSalary ?? "?"} ${j.currency ?? "USD"}` : null,
      description: j.description ?? null,
    }
  })

  if (opts.format === "json") {
    process.stdout.write(
      JSON.stringify(
        {
          meta: {
            count: results.length,
            total_fetched_raw: allFiltered.length,
            query: opts.query ?? null,
            filter: "Cuba-compatible 100% remote (worldwide/unrestricted)" + (seniorityFilter.size > 0 ? `, seniority: ${[...seniorityFilter].join(', ')}` : ''),
          },
          results,
        },
        null,
        2,
      ) + "\n",
    )
  } else if (opts.format === "table") {
    process.stdout.write(`Found ${results.length} Cuba-compatible remote job(s) on Himalayas:\n\n`)
    process.stdout.write(
      `#   | Title                                    | Company            | Location      | Date       | URL\n`,
    )
    process.stdout.write(
      `----|------------------------------------------|--------------------|---------------|------------|-------------------------------------------\n`,
    )
    results.forEach((r, idx) => {
      const num = String(idx + 1).padEnd(3)
      const title = (r.title ?? "").slice(0, 40).padEnd(40)
      const company = (r.company ?? "").slice(0, 18).padEnd(18)
      const loc = (r.location ?? "").slice(0, 13).padEnd(13)
      const date = (r.date ?? "").padEnd(10)
      const url = r.url ?? ""
      process.stdout.write(`${num} | ${title} | ${company} | ${loc} | ${date} | ${url}\n`)
    })
  } else {
    // plain
    results.forEach((r, idx) => {
      process.stdout.write(`[${idx + 1}] ${r.title}\n`)
      process.stdout.write(`    Company:  ${r.company}\n`)
      process.stdout.write(`    Location: ${r.location}\n`)
      process.stdout.write(`    Date:     ${r.date ?? "N/A"}\n`)
      process.stdout.write(`    URL:      ${r.url}\n`)
      process.stdout.write(`    Salary:   ${r.salary ?? "Not specified"}\n\n`)
    })
  }

  return 0
}