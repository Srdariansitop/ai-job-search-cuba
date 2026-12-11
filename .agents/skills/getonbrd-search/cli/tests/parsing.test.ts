import { describe, test, expect } from "bun:test"
import {
  buildGetOnBrdSearchUrl,
  cleanHtml,
  parseGetOnBrdCards,
  parseGetOnBrdDetail,
} from "../src/helpers.js"

describe("getonbrd helper — cleanHtml", () => {
  test("strips HTML tags and decodes named entities", () => {
    expect(cleanHtml("<p>Senior Python &amp; Go Developer</p>")).toBe("Senior Python & Go Developer")
  })
})

describe("getonbrd helper — search URL", () => {
  test("builds correct search URL", () => {
    expect(buildGetOnBrdSearchUrl("python", 1)).toBe("https://www.getonbrd.com/jobs?utf8=%E2%9C%93&q=python")
  })
})

describe("getonbrd helper — listing cards", () => {
  const html = `
    <div class="jobs-list">
      <div class="job-item">
        <a href="/jobs/python-developer-remote">
          <h2>Python Developer</h2>
          <span class="company">Acme Corp</span>
          <span class="location">Remote</span>
          <time>2 days ago</time>
        </a>
      </div>
    </div>
  `

  test("parses job cards correctly", () => {
    const results = parseGetOnBrdCards(html, "https://www.getonbrd.com")
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].title).toBe("Python Developer")
    expect(results[0].company).toBe("Acme Corp")
    expect(results[0].location).toBe("Remote")
    expect(results[0].url).toBe("https://www.getonbrd.com/jobs/python-developer-remote")
  })
})
