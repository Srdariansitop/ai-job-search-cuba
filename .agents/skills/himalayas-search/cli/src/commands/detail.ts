import { apiBaseUrl, normalizeToken, type HimalayasJob } from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const targetId = opts.id.toLowerCase()
  const maxPages = 20

  let cursor: string | undefined
  let pagesFetched = 0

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
          error: `Himalayas API returned status ${res.status}`,
          code: "HTTP_ERROR",
        }) + "\n",
      )
      return 1
    }

    let data: { jobs?: HimalayasJob[]; nextCursor?: string }
    try {
      data = await res.json()
    } catch (e) {
      process.stderr.write(
        JSON.stringify({
          error: `Failed to parse Himalayas API JSON response`,
          code: "PARSE_ERROR",
        }) + "\n",
      )
      return 1
    }

    const jobs = data.jobs ?? []
    pagesFetched++

    for (const job of jobs) {
      const guid = (job.guid ?? "").toLowerCase()
      const appLink = (job.applicationLink ?? "").toLowerCase()
      const slug = (job.companySlug ?? "").toLowerCase()

      const guidMatch = guid.includes(targetId)
      const appLinkMatch = appLink.includes(targetId)
      const slugMatch = slug.includes(targetId)
      const targetInSlug = targetId.includes(slug)

      if (guidMatch || appLinkMatch || slugMatch || targetInSlug) {
        const detailObj = {
          title: job.title,
          company: job.companyName,
          location_restrictions: job.locationRestrictions ?? [],
          employment_type: job.employmentType ?? null,
          salary: job.minSalary ? `${job.minSalary} - ${job.maxSalary ?? "?"} ${job.currency ?? "USD"}` : null,
          seniority: job.seniority ?? [],
          categories: job.categories ?? [],
          pub_date: job.pubDate ? new Date(job.pubDate * 1000).toISOString() : null,
          expiry_date: job.expiryDate ? new Date(job.expiryDate * 1000).toISOString() : null,
          application_link: job.applicationLink ?? job.guid,
          description: job.description ?? null,
        }

        if (opts.format === "json") {
          process.stdout.write(JSON.stringify(detailObj, null, 2) + "\n")
        } else {
          process.stdout.write(`Title:    ${detailObj.title}\n`)
          process.stdout.write(`Company:  ${detailObj.company}\n`)
          process.stdout.write(`Location: ${detailObj.location_restrictions.length ? detailObj.location_restrictions.join(", ") : "Worldwide"}\n`)
          process.stdout.write(`Type:     ${detailObj.employment_type ?? "N/A"}\n`)
          process.stdout.write(`Salary:   ${detailObj.salary ?? "N/A"}\n`)
          process.stdout.write(`URL:      ${detailObj.application_link}\n\n`)
          process.stdout.write(`Description:\n${detailObj.description ?? "N/A"}\n`)
        }

        return 0
      }
    }

    if (!data.nextCursor || pagesFetched >= maxPages) {
      break
    }
    cursor = data.nextCursor
  }

  process.stderr.write(
    JSON.stringify({
      error: `Job not found matching ID/slug/URL "${opts.id}"`,
      code: "NOT_FOUND",
    }) + "\n",
  )
  return 1
}