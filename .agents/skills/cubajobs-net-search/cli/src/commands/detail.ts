import { apiBaseUrl, parseCubaJobsDetail, type CubaJobsJobDetail } from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

function writeDetail(detail: CubaJobsJobDetail, format: "json" | "plain"): void {
  if (format === "json") {
    process.stdout.write(JSON.stringify(detail, null, 2) + "\n")
    return
  }

  process.stdout.write(`Title:    ${detail.title}\n`)
  if (detail.company) process.stdout.write(`Company:  ${detail.company}\n`)
  process.stdout.write(`Location: ${detail.location ?? "Cuba / Remoto"}\n`)
  if (detail.date) process.stdout.write(`Date:     ${detail.date}\n`)
  process.stdout.write(`URL:      ${detail.url}\n\n`)
  process.stdout.write(`Description:\n${detail.description ?? "N/A"}\n`)
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const baseUrl = apiBaseUrl()
  const targetUrl = opts.id.startsWith("http") ? opts.id : `${baseUrl}${opts.id.startsWith("/") ? "" : "/"}${opts.id}`

  let res: Response
  try {
    res = await fetch(targetUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; AIJobSearchCuba/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
    })
  } catch (e) {
    process.stderr.write(
      JSON.stringify({
        error: `Failed to connect to cubajobs.net detail page: ${e instanceof Error ? e.message : String(e)}`,
        code: "NETWORK_ERROR",
      }) + "\n",
    )
    return 1
  }

  if (!res.ok) {
    process.stderr.write(
      JSON.stringify({
        error: `cubajobs.net returned status ${res.status}`,
        code: "HTTP_ERROR",
      }) + "\n",
    )
    return 1
  }

  const html = await res.text()
  const detail = parseCubaJobsDetail(html, targetUrl)
  writeDetail(detail, opts.format)
  return 0
}
