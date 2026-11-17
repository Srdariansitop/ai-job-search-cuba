import { apiBaseUrl, cleanHtml, extractGuid, matchGroup, parseCubisimaJob, type CubisimaJobDetail } from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

function writeDetail(detail: CubisimaJobDetail, format: "json" | "plain"): void {
  if (format === "json") {
    process.stdout.write(JSON.stringify(detail, null, 2) + "\n")
    return
  }

  process.stdout.write(`Title:    ${detail.title}\n`)
  if (detail.company) process.stdout.write(`Company:  ${detail.company}\n`)
  process.stdout.write(`Location: ${detail.location ?? "Cuba"}\n`)
  if (detail.date) process.stdout.write(`Date:     ${detail.date}\n`)
  process.stdout.write(`URL:      ${detail.url}\n\n`)
  process.stdout.write(`Description:\n${detail.description ?? "N/A"}\n`)
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const baseUrl = apiBaseUrl()
  const guid = extractGuid(opts.id)

  if (guid) {
    const apiUrl = `${baseUrl}/empleos/empleo-api/${guid}`
    let res: Response
    try {
      res = await fetch(apiUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; AIJobSearchCuba/1.0)",
          Accept: "application/json",
        },
      })
    } catch (e) {
      process.stderr.write(
        JSON.stringify({
          error: `Failed to connect to Cubisima detail API: ${e instanceof Error ? e.message : String(e)}`,
          code: "NETWORK_ERROR",
        }) + "\n",
      )
      return 1
    }

    if (res.ok) {
      const raw: unknown = await res.json()
      const detail = parseCubisimaJob(raw, apiUrl)
      writeDetail(detail, opts.format)
      return 0
    }

    if (!opts.id.startsWith("http")) {
      process.stderr.write(
        JSON.stringify({
          error: `cubisima.com detail API returned status ${res.status}`,
          code: "HTTP_ERROR",
        }) + "\n",
      )
      return 1
    }
  }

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
        error: `Failed to connect to Cubisima detail page: ${e instanceof Error ? e.message : String(e)}`,
        code: "NETWORK_ERROR",
      }) + "\n",
    )
    return 1
  }

  if (!res.ok) {
    process.stderr.write(
      JSON.stringify({
        error: `cubisima.com returned status ${res.status}`,
        code: "HTTP_ERROR",
      }) + "\n",
    )
    return 1
  }

  const html = await res.text()
  const title = cleanHtml(
    matchGroup(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i) ?? matchGroup(html, /<title[^>]*>([\s\S]*?)<\/title>/i),
  )
  const metaDescription = matchGroup(
    html,
    /<meta[^>]*name="description"[^>]*content="([^"]*)"[^>]*>/i,
  )
  const detail: CubisimaJobDetail = {
    title: title ?? "Cubisima Offer",
    company: null,
    location: null,
    date: null,
    url: targetUrl,
    description: cleanHtml(metaDescription),
  }

  writeDetail(detail, opts.format)
  return 0
}
