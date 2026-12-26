import { describe, test, expect } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import {
  buildGetOnBrdApiSearchUrl,
  buildGetOnBrdDetailUrl,
  cleanHtml,
  parseGetOnBrdApiPage,
  parseGetOnBrdDetail,
} from "../src/helpers.js"
import { keepResult } from "../src/commands/search.js"

const fixture = (name: string) => readFileSync(join(import.meta.dir, "fixtures", name), "utf8")

describe("getonbrd helper — cleanHtml", () => {
  test("strips HTML tags and decodes named entities", () => {
    expect(cleanHtml("<p>Senior Python &amp; Go Developer</p>")).toBe("Senior Python & Go Developer")
  })
})

describe("getonbrd helper — URLs", () => {
  test("builds the JSON search API URL with expanded relations", () => {
    const url = new URL(buildGetOnBrdApiSearchUrl("python django", 2, 50, "https://www.getonbrd.com"))
    expect(url.pathname).toBe("/api/v0/search/jobs")
    expect(url.searchParams.get("query")).toBe("python django")
    expect(url.searchParams.get("page")).toBe("2")
    expect(url.searchParams.get("per_page")).toBe("50")
    expect(JSON.parse(url.searchParams.get("expand")!)).toEqual(["company", "seniority", "modality"])
  })
  test("an empty query is allowed (all jobs)", () => {
    expect(new URL(buildGetOnBrdApiSearchUrl(undefined, 1)).searchParams.get("query")).toBe("")
  })
  test("detail accepts an id, a path or a URL", () => {
    expect(buildGetOnBrdDetailUrl("backend-dev-acme-remote", "https://www.getonbrd.com")).toBe(
      "https://www.getonbrd.com/jobs/backend-dev-acme-remote",
    )
    expect(buildGetOnBrdDetailUrl("/jobs/programming/x", "https://www.getonbrd.com")).toBe("https://www.getonbrd.com/jobs/programming/x")
    expect(buildGetOnBrdDetailUrl("https://www.getonbrd.com/jobs/x")).toBe("https://www.getonbrd.com/jobs/x")
  })
})

describe("getonbrd helper — API page parsing (real response)", () => {
  const page = parseGetOnBrdApiPage(JSON.parse(fixture("search-backend.json")), "https://www.getonbrd.com")

  test("maps every job with clean, separate fields", () => {
    expect(page.results).toHaveLength(10)
    expect(page.totalPages).toBeGreaterThan(1)
    for (const r of page.results) {
      expect(r.title.length).toBeGreaterThan(0)
      expect(r.company).toBeTruthy()
      expect(r.title).not.toContain(r.company!)
      expect(r.url).toMatch(/^https:\/\/www\.getonbrd\.com\/jobs\//)
      expect(r.url).not.toContain(":8443")
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(r.remote_modality).toMatch(/^(fully_remote|remote_local|hybrid|no_remote)$/)
    }
  })

  test("maps a known fully remote offer", () => {
    const lisit = page.results.find((r) => r.id === "desarrollador-backend-cloud-lisit-remote")
    expect(lisit).toMatchObject({
      title: "Desarrollador Back-end / Cloud",
      company: "Lisit",
      remote_modality: "fully_remote",
      date: "2026-12-22",
    })
  })

  test("rejects a payload without a data array", () => {
    expect(() => parseGetOnBrdApiPage({ error: "nope" })).toThrow()
  })
})

describe("getonbrd search — filters", () => {
  const now = new Date("2026-12-26T12:00:00Z")
  const page = parseGetOnBrdApiPage(JSON.parse(fixture("search-backend.json")))

  test("keeps only fully_remote by default", () => {
    const kept = page.results.filter((r) => keepResult(r, {}, now))
    expect(kept.length).toBeGreaterThan(0)
    expect(kept.every((r) => r.remote_modality === "fully_remote")).toBe(true)
    expect(page.results.filter((r) => keepResult(r, { anyModality: true }, now))).toHaveLength(page.results.length)
  })

  test("jobage uses the published date", () => {
    const base = page.results[0]
    expect(keepResult({ ...base, remote_modality: "fully_remote", date: "2026-12-20" }, { jobage: 14 }, now)).toBe(true)
    expect(keepResult({ ...base, remote_modality: "fully_remote", date: "2026-11-01" }, { jobage: 14 }, now)).toBe(false)
  })
})

describe("getonbrd helper — detail JSON-LD (real page)", () => {
  const detail = parseGetOnBrdDetail(fixture("detail-lisit.html"), "https://www.getonbrd.com/jobs/programming/desarrollador-backend-cloud-lisit-remote")

  test("reads title, company, date and full description", () => {
    expect(detail.title).toBe("Desarrollador Back-end / Cloud")
    expect(detail.company).toBe("Lisit")
    expect(detail.date).toBe("2026-12-22")
    expect(detail.description).toContain("Desarrollador Backend con experiencia en Cloud")
  })

  test("reports the eligible countries and whether Cuba is among them", () => {
    expect(detail.eligible_countries).toContain("Cuba")
    expect(detail.cuba_eligible).toBe(true)
  })

  test("cuba_eligible is false when countries are listed without Cuba, null when none", () => {
    const ld = (reqs: unknown) =>
      `<script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", title: "X", applicantLocationRequirements: reqs })}</script>`
    expect(parseGetOnBrdDetail(ld([{ "@type": "Country", name: "Chile" }]), "u").cuba_eligible).toBe(false)
    expect(parseGetOnBrdDetail(ld(undefined), "u").cuba_eligible).toBeNull()
  })
})
