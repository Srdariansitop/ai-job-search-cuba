import { describe, test, expect } from "bun:test"
import {
  buildCubaJobsSearchUrl,
  cleanHtml,
  extractElementByClass,
  parseCubaJobsCards,
  parseCubaJobsDetail,
} from "../src/helpers"

describe("cubajobs-net helper — cleanHtml", () => {
  test("strips HTML tags and decodes named entities", () => {
    expect(cleanHtml("<p>Desarrollador Python &amp; Go</p>")).toBe("Desarrollador Python & Go")
  })
  test("decodes numeric entities", () => {
    expect(cleanHtml("<p>We&#8217;re hiring</p>")).toBe("We’re hiring")
  })
  test("converts list items to bullets", () => {
    expect(cleanHtml("<ul><li>Java</li><li>Kafka</li></ul>")).toBe("- Java\n- Kafka")
  })
  test("returns null for empty input", () => {
    expect(cleanHtml(null)).toBeNull()
    expect(cleanHtml("")).toBeNull()
  })
})

describe("cubajobs-net helper — balanced extraction", () => {
  test("keeps nested divs inside the matched element", () => {
    const html =
      '<div class="job_description"><p>Start</p><div><p>Nested</p></div><p>End</p></div><div class="other">Ignore</div>'
    const inner = extractElementByClass(html, "div", "job_description")
    expect(inner).toContain("Start")
    expect(inner).toContain("Nested")
    expect(inner).toContain("End")
    expect(inner).not.toContain("Ignore")
  })
})

describe("cubajobs-net helper — search URL", () => {
  test("uses the listing page without a query", () => {
    expect(buildCubaJobsSearchUrl(undefined, 1)).toBe("https://cubajobs.net/buscar-trabajo/")
  })
  test("uses server-side keywords and pagination", () => {
    expect(buildCubaJobsSearchUrl("software engineer", 2)).toBe(
      "https://cubajobs.net/buscar-trabajo/?search_keywords=software+engineer&cj_job_page=2",
    )
  })
})

describe("cubajobs-net helper — listing cards", () => {
  const html = `
    <ul class="job_listings job-list full new-layout">
      <li class="cj-feed-card job post-22916 job_listing type-job_listing">
        <a class="cj-feed-card-link" href="https://cubajobs.net/job/representante-comercial/">
          <span class="cj-feed-logo-slot av">X</span>
          <div class="cj-feed-card-content">
            <h2 id="cj-feed-title-22916"><span class="cj-feed-title-link">Representante comercial B2B</span></h2>
            <p class="cj-feed-company jc"><b>ACME Cuba</b></p>
            <div class="cj-feed-meta meta">
              <span class="cj-feed-location"><svg viewBox="0 0 24 24"><path d="M19 10"></path></svg>Cuba</span>
              <span class="cj-feed-employment"><span>Freelance</span><span>En remoto</span></span>
            </div>
          </div>
          <time datetime="2026-11-03">Publicado hace 2 semanas</time>
        </a>
      </li>
    </ul>
  `

  test("extracts title, company, location and date from feed cards", () => {
    const results = parseCubaJobsCards(html)
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      title: "Representante comercial B2B",
      company: "ACME Cuba",
      location: "Cuba",
      date: "2026-11-03",
      url: "https://cubajobs.net/job/representante-comercial/",
    })
  })
})

describe("cubajobs-net helper — job detail", () => {
  const html = `
    <div id="titlebar" class="single titlebar-boxed-company-info">
      <span class="location"><a href="#">Remote (Remote)</a></span>
      <h1>Software Engineer - AI &amp; Data <span class="job-type trabajo-tiempo-completo">Jornada completa</span></h1>
    </div>
    <div class="company-info left-company-logo">
      <div class="content"><h4><strong>NextMade</strong></h4></div>
    </div>
    <time datetime="2026-11-03">Publicado hace 2 semanas</time>
    <div class="single_job_listing">
      <div class="job_description">
        <p>We&#8217;re looking for a senior <b>Java</b> engineer.</p>
        <div><p>Nested requirement</p></div>
      </div>
    </div>
  `

  test("reads the real job_description div with nested content", () => {
    const detail = parseCubaJobsDetail(html, "https://cubajobs.net/job/software-engineer/")
    expect(detail.title).toBe("Software Engineer - AI & Data")
    expect(detail.company).toBe("NextMade")
    expect(detail.location).toBe("Remote (Remote)")
    expect(detail.date).toBe("2026-11-03")
    expect(detail.description).toContain("We’re looking for a senior Java engineer.")
    expect(detail.description).toContain("Nested requirement")
    expect(detail.description).not.toContain("Jornada completa")
  })
})
