import { describe, test, expect } from "bun:test"
import {
  buildFeedUrl,
  buildSearchUrl,
  extractSeniorityTokens,
  isCubaCompatibleRemote,
  normalizeSeniorityFilter,
  type HimalayasJob,
} from "../src/helpers"
import { keepJob } from "../src/commands/search"

function sampleJob(locationRestrictions: string[]): HimalayasJob {
  return {
    title: "Software Engineer",
    companyName: "Acme Corp",
    locationRestrictions,
  }
}

describe("isCubaCompatibleRemote — strict Cuba & remote filtering", () => {
  test("allows jobs with empty location restrictions (worldwide/unrestricted)", () => {
    expect(isCubaCompatibleRemote(sampleJob([]))).toBe(true)
  })

  test("allows jobs with Worldwide or Global restriction", () => {
    expect(isCubaCompatibleRemote(sampleJob(["Worldwide"]))).toBe(true)
    expect(isCubaCompatibleRemote(sampleJob(["Global"]))).toBe(true)
    expect(isCubaCompatibleRemote(sampleJob(["Anywhere"]))).toBe(true)
    expect(isCubaCompatibleRemote(sampleJob(["Latin America"]))).toBe(true)
  })

  test("rejects jobs restricted to specific countries (e.g. United States, Spain, Philippines)", () => {
    expect(isCubaCompatibleRemote(sampleJob(["United States"]))).toBe(false)
    expect(isCubaCompatibleRemote(sampleJob(["Spain"]))).toBe(false)
    expect(isCubaCompatibleRemote(sampleJob(["Philippines"]))).toBe(false)
    expect(isCubaCompatibleRemote(sampleJob(["United States", "Canada"]))).toBe(false)
  })
})

describe("isCubaCompatibleRemote — long allow-lists", () => {
  // Sanctions-driven allow-lists name ~100 countries but leave Cuba (and Iran, Syria, North Korea...) out.
  const manyCountries = [
    "Albania", "Argentina", "Armenia", "Australia", "Austria", "Bangladesh", "Belgium", "Bolivia", "Bosnia and Herzegovina",
    "Brazil", "Bulgaria", "Canada", "Chile", "Colombia", "Costa Rica", "Croatia", "Cyprus", "Czechia", "Denmark",
    "Dominican Republic", "Ecuador", "Egypt", "El Salvador", "Estonia", "Finland", "France", "Georgia", "Germany", "Ghana",
    "Greece", "Guatemala", "Honduras", "Hungary", "Iceland", "India", "Indonesia", "Ireland", "Israel", "Italy", "Jamaica",
    "Japan", "Jordan", "Kazakhstan", "Kenya", "Latvia", "Lithuania", "Luxembourg", "Malaysia", "Malta", "Mexico", "Moldova",
    "Montenegro", "Morocco", "Nepal", "Netherlands", "New Zealand", "Nicaragua", "Nigeria", "North Macedonia", "Norway",
    "Pakistan", "Panama", "Paraguay", "Peru", "Philippines", "Poland", "Portugal", "Puerto Rico", "Romania", "Rwanda",
    "Serbia", "Singapore", "Slovakia", "Slovenia", "South Africa", "South Korea", "Spain", "Sri Lanka", "Sweden",
    "Switzerland", "Taiwan", "Tanzania", "Thailand", "Trinidad and Tobago", "Tunisia", "Turkey", "Uganda", "Ukraine",
    "United Arab Emirates", "United Kingdom", "United States", "Uruguay", "Uzbekistan", "Vietnam", "Zambia",
    "Algeria", "Azerbaijan", "Bahrain", "Botswana", "Cambodia", "Cameroon", "Ethiopia", "Kuwait", "Lebanon", "Mongolia",
    "Oman", "Qatar", "Saudi Arabia",
  ]

  test("rejects a ~107-country allow-list that omits Cuba", () => {
    expect(manyCountries.length).toBeGreaterThanOrEqual(100)
    expect(isCubaCompatibleRemote(sampleJob(manyCountries))).toBe(false)
  })

  test("accepts an allow-list that explicitly includes Cuba", () => {
    expect(isCubaCompatibleRemote(sampleJob([...manyCountries, "Cuba"]))).toBe(true)
  })
})

describe("extractSeniorityTokens", () => {
  test("detects seniority from the title (regression: literal \\\\b never matched)", () => {
    expect(extractSeniorityTokens(undefined, "Junior Backend Developer")).toEqual(["junior"])
    expect(extractSeniorityTokens(undefined, "Jr. Python Engineer")).toEqual(["junior"])
    expect(extractSeniorityTokens(undefined, "Senior Backend Engineer")).toEqual(["senior"])
    expect(extractSeniorityTokens(undefined, "Backend Engineer")).toEqual([])
  })

  test("maps Himalayas seniority values including hyphenated ones", () => {
    expect(extractSeniorityTokens(["Entry-level"])).toEqual(["junior"])
    expect(extractSeniorityTokens(["Mid-level"])).toEqual(["mid"])
    expect(extractSeniorityTokens(["Senior", "Director"])).toEqual(["senior"])
  })

  test("normalizes --seniority flag values", () => {
    expect(normalizeSeniorityFilter("entry-level")).toBe("junior")
    expect(normalizeSeniorityFilter("Mid-Level")).toBe("mid")
    expect(normalizeSeniorityFilter("senior")).toBe("senior")
  })
})

describe("URL builders", () => {
  test("search uses /search with worldwide=true and page numbers", () => {
    expect(buildSearchUrl("backend node", 1, "https://himalayas.app/jobs/api")).toBe(
      "https://himalayas.app/jobs/api/search?q=backend+node&worldwide=true",
    )
    expect(buildSearchUrl("backend", 3, "https://himalayas.app/jobs/api")).toBe(
      "https://himalayas.app/jobs/api/search?q=backend&worldwide=true&page=3",
    )
  })

  test("feed uses cursor pagination", () => {
    expect(buildFeedUrl(undefined, "https://himalayas.app/jobs/api")).toBe("https://himalayas.app/jobs/api?limit=20")
    expect(buildFeedUrl("abc", "https://himalayas.app/jobs/api")).toBe("https://himalayas.app/jobs/api?limit=20&cursor=abc")
  })
})

describe("keepJob", () => {
  const now = Date.UTC(2026, 11, 26)
  const fresh = Math.floor(now / 1000) - 3 * 86400
  const base: HimalayasJob = { title: "Backend Engineer", companyName: "Acme", locationRestrictions: [], pubDate: fresh }
  const opts = { jobage: 14, seniority: new Set<string>() }

  test("applies jobage on pubDate seconds", () => {
    expect(keepJob(base, opts, now)).toBe(true)
    expect(keepJob({ ...base, pubDate: fresh - 30 * 86400 }, opts, now)).toBe(false)
  })

  test("applies seniority and local query only when asked", () => {
    expect(keepJob({ ...base, seniority: ["Senior"] }, { ...opts, seniority: new Set(["junior"]) }, now)).toBe(false)
    expect(keepJob({ ...base, title: "Junior Backend Engineer" }, { ...opts, seniority: new Set(["junior"]) }, now)).toBe(true)
    expect(keepJob(base, { ...opts, localQuery: "kafka" }, now)).toBe(false)
    expect(keepJob(base, { ...opts, localQuery: "backend" }, now)).toBe(true)
  })
})
