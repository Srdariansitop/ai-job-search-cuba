import {
  buildFeedUrl,
  buildSearchUrl,
  extractSeniorityTokens,
  isCubaCompatibleRemote,
  normalizeSeniorityFilter,
  normalizeToken,
  type HimalayasJob,
} from "../helpers.js"

export interface SearchOpts {
  query?: string
  jobage: number
  limit: number
  format: "json" | "table" | "plain"
  seniority?: string[]
  pages?: number
}

interface HimalayasPage {
  jobs?: HimalayasJob[]
  totalCount?: number
  offset?: number
  nextCursor?: string
}

type FetchOutcome = { ok: true; data: HimalayasPage } | { ok: false; code: number }

async function fetchPage(url: string): Promise<FetchOutcome> {
  let res: Response
  try {
    res = await fetch(url, {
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
    return { ok: false, code: 1 }
  }

  if (!res.ok) {
    process.stderr.write(
      JSON.stringify({
        error: `Himalayas API returned status ${res.status} ${res.statusText}`,
        code: "HTTP_ERROR",
      }) + "\n",
    )
    return { ok: false, code: 1 }
  }

  try {
    return { ok: true, data: (await res.json()) as HimalayasPage }
  } catch (e) {
    process.stderr.write(
      JSON.stringify({
        error: `Failed to parse Himalayas API JSON response: ${e instanceof Error ? e.message : String(e)}`,
        code: "PARSE_ERROR",
      }) + "\n",
    )
    return { ok: false, code: 1 }
  }
}

export interface FilterOpts {
  jobage: number
  seniority: Set<string>
  /** Only set in feed mode: the server-side search already matched the query. */
  localQuery?: string
}

export function keepJob(job: HimalayasJob, opts: FilterOpts, now = Date.now()): boolean {
  // 1. Must be Cuba compatible & remote
  if (!isCubaCompatibleRemote(job)) return false

  // 2. Job age check if pubDate exists (pubDate is in seconds)
  if (job.pubDate && now - job.pubDate * 1000 > opts.jobage * 24 * 60 * 60 * 1000) return false

  // 3. Seniority filter
  if (opts.seniority.size > 0) {
    const jobSeniority = extractSeniorityTokens(job.seniority, job.title)
    if (![...opts.seniority].some((f) => jobSeniority.includes(f))) return false
  }

  // 4. Local query token matching (feed mode only)
  if (opts.localQuery) {
    const qTokens = opts.localQuery.toLowerCase().split(/\s+/).map(normalizeToken).filter((t) => t.length >= 2)
    if (qTokens.length > 0) {
      const normalized = normalizeToken(`${job.title} ${job.companyName} ${job.description || ""}`)
      if (!qTokens.some((t) => normalized.includes(t))) return false
    }
  }

  return true
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  const maxPages = opts.pages ?? 20
  const query = opts.query?.trim() || undefined

  // Seniority filter tokens (from --seniority flag; empty set = no filter)
  const seniority = new Set<string>(
    (opts.seniority ?? []).map((s) => normalizeSeniorityFilter(s)).filter((s): s is string => Boolean(s)),
  )
  const filter: FilterOpts = { jobage: opts.jobage, seniority }

  const allFiltered: HimalayasJob[] = []
  const seen = new Set<string>()
  let rawFetched = 0
  let cursor: string | undefined

  for (let page = 1; page <= maxPages && allFiltered.length < opts.limit; page++) {
    // With a query: server-side search restricted to worldwide jobs (page-numbered, no cursor).
    // Without a query: the general browse feed (cursor-paginated).
    const pageUrl = query ? buildSearchUrl(query, page) : buildFeedUrl(cursor)
    const outcome = await fetchPage(pageUrl)
    if (!outcome.ok) {
      if (allFiltered.length === 0) return outcome.code
      break
    }

    const data = outcome.data
    const rawJobs = data.jobs ?? []
    rawFetched += rawJobs.length

    for (const job of rawJobs) {
      const key = job.guid ?? job.applicationLink ?? `${job.companyName}|${job.title}`
      if (seen.has(key)) continue
      seen.add(key)
      if (!keepJob(job, filter)) continue
      allFiltered.push(job)
      if (allFiltered.length >= opts.limit) break
    }

    if (rawJobs.length === 0) break
    if (query) {
      const offset = data.offset ?? (page - 1) * 20
      if (typeof data.totalCount === "number" && offset + rawJobs.length >= data.totalCount) break
    } else {
      if (!data.nextCursor) break
      cursor = data.nextCursor
    }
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
            total_fetched_raw: rawFetched,
            query: query ?? null,
            mode: query ? "search (worldwide=true)" : "feed",
            filter: "Cuba-compatible 100% remote (worldwide/unrestricted)" + (seniority.size > 0 ? `, seniority: ${[...seniority].join(", ")}` : ""),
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