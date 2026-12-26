import { apiBaseUrl, buildGetOnBrdDetailUrl, parseGetOnBrdDetail, type GetOnBrdJobDetail } from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

function writeDetail(detail: GetOnBrdJobDetail, format: "json" | "plain"): void {
  if (format === "json") {
    process.stdout.write(JSON.stringify(detail, null, 2) + "\n")
    return
  }

  process.stdout.write(`Title:    ${detail.title}\n`)
  if (detail.company) process.stdout.write(`Company:  ${detail.company}\n`)
  process.stdout.write(`Location: ${detail.location ?? "Remote / Latin America"}\n`)
  if (detail.date) process.stdout.write(`Date:     ${detail.date}\n`)
  if (detail.cuba_eligible !== null) process.stdout.write(`Cuba OK:  ${detail.cuba_eligible ? "yes" : "no (not in eligible countries)"}\n`)
  process.stdout.write(`URL:      ${detail.url}\n\n`)
  process.stdout.write(`Description:\n${detail.description ?? "N/A"}\n`)
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const baseUrl = apiBaseUrl()
  const targetUrl = buildGetOnBrdDetailUrl(opts.id, baseUrl)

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
        error: `Failed to connect to getonbrd.com detail page: ${e instanceof Error ? e.message : String(e)}`,
        code: "NETWORK_ERROR",
      }) + "\n",
    )
    return 1
  }

  if (!res.ok) {
    process.stderr.write(
      JSON.stringify({
        error: `getonbrd.com returned status ${res.status}`,
        code: "HTTP_ERROR",
      }) + "\n",
    )
    return 1
  }

  const html = await res.text()
  const detail = parseGetOnBrdDetail(html, targetUrl)
  writeDetail(detail, opts.format)
  return 0
}
