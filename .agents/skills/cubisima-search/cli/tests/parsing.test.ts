import { describe, test, expect } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import {
  buildCubisimaSearchUrl,
  cleanHtml,
  extractGuid,
  hasEmptyResultsMarker,
  parseCubisimaCards,
  parseCubisimaJob,
  relativeDateToIso,
} from "../src/helpers"
import { isWithinJobAge } from "../src/commands/search"

describe("cubisima helper — cleanHtml", () => {
  test("strips HTML tags and decodes named entities", () => {
    expect(cleanHtml("<div>Empleos &amp; Oportunidades</div>")).toBe("Empleos & Oportunidades")
  })
  test("decodes numeric entities", () => {
    expect(cleanHtml("<p>We&#8217;re &amp; &#225;listos</p>")).toBe("We’re & álistos")
  })
  test("converts list items to bullets", () => {
    expect(cleanHtml("<ul><li>Uno</li><li>Dos</li></ul>")).toBe("- Uno\n- Dos")
  })
  test("returns null for empty input", () => {
    expect(cleanHtml(null)).toBeNull()
    expect(cleanHtml("")).toBeNull()
  })
})

describe("cubisima helper — search URL", () => {
  test("uses the offers listing without a query", () => {
    expect(buildCubisimaSearchUrl(undefined, 1)).toBe("https://www.cubisima.com/empleos/ofertas/")
  })
  test("uses the portal query path with underscores and pagination", () => {
    expect(buildCubisimaSearchUrl("recursos humanos", 2)).toBe(
      "https://www.cubisima.com/empleos/ofertas/recursos_humanos/?page=2",
    )
  })
})

describe("cubisima helper — guid extraction", () => {
  test("accepts a bare guid", () => {
    expect(extractGuid("40161!1")).toBe("40161!1")
  })
  test("accepts the detail API URL", () => {
    expect(extractGuid("https://www.cubisima.com/empleos/empleo-api/40161!1")).toBe("40161!1")
  })
  test("accepts a public offer URL", () => {
    expect(extractGuid("https://www.cubisima.com/empleos/ofertas/recursos-humanos/centro-habana-la-habana/40161!1")).toBe(
      "40161!1",
    )
  })
  test("decodes an encoded bang", () => {
    expect(extractGuid("https://www.cubisima.com/empleos/empleo-api/40161%211")).toBe("40161!1")
  })
  test("returns null for unrelated input", () => {
    expect(extractGuid("https://www.cubisima.com/empleos/")).toBeNull()
  })
})

describe("cubisima helper — relative dates", () => {
  const now = new Date("2026-12-26T15:00:00Z")
  test("maps today / yesterday", () => {
    expect(relativeDateToIso("Hoy", now)).toBe("2026-12-26")
    expect(relativeDateToIso("Ayer", now)).toBe("2026-12-25")
    expect(relativeDateToIso("Hace 3 horas", now)).toBe("2026-12-26")
  })
  test("maps days, weeks, months and years with or without accents", () => {
    expect(relativeDateToIso("Hace 2 días", now)).toBe("2026-12-24")
    expect(relativeDateToIso("Hace 1 dia", now)).toBe("2026-12-25")
    expect(relativeDateToIso("Hace 2 semanas", now)).toBe("2026-12-12")
    expect(relativeDateToIso("Hace un mes", now)).toBe("2026-11-26")
    expect(relativeDateToIso("Hace 1 año", now)).toBe("2025-12-26")
  })
  test("keeps absolute ISO dates and rejects unknown labels", () => {
    expect(relativeDateToIso("2026-07-19 05:51:35", now)).toBe("2026-07-19")
    expect(relativeDateToIso("pronto", now)).toBeNull()
    expect(relativeDateToIso(null, now)).toBeNull()
  })
})

describe("cubisima helper — card parsing (2026 c26 markup)", () => {
  const now = new Date("2026-12-26T15:00:00Z")
  const fixture = readFileSync(join(import.meta.dir, "fixtures", "ofertas.html"), "utf8")
  const empty = readFileSync(join(import.meta.dir, "fixtures", "ofertas-vacio.html"), "utf8")

  test("extracts all 30 cards from a real listing page", () => {
    const results = parseCubisimaCards(fixture, "https://www.cubisima.com", now)
    expect(results).toHaveLength(30)
    for (const r of results) {
      expect(r.id).toMatch(/^\d+!\d+$/)
      expect(r.title.length).toBeGreaterThan(0)
      expect(r.title).not.toContain("<")
      expect(r.url).toBe(`https://www.cubisima.com/empleos/empleo-api/${r.id}`)
      expect(r.publicUrl).toMatch(/^https:\/\/www\.cubisima\.com\/empleos\/oferta\//)
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  test("maps title, company, location and date of a known card", () => {
    const first = parseCubisimaCards(fixture, "https://www.cubisima.com", now)[0]
    expect(first).toMatchObject({
      id: "40561!1",
      title: "Especialista Económico",
      company: "UEB Casas de Alojamiento. Expoholguin",
      location: "Holguín, Holguin",
      dateLabel: "Ayer",
      date: "2026-12-25",
      publicUrl: "https://www.cubisima.com/empleos/oferta/especialista-economico-holguin-40561",
    })
  })

  test("a card without a company line keeps the location", () => {
    const html = `<li class="c26-emp-card" id="1!1"><a class="c26-emp-card-link" href="/empleos/oferta/x-1">
      <span class="c26-emp-card-meta"><span class="c26-emp-card-when">Hoy · <span class="c26-emp-sr">vistas: </span>3</span></span>
      <strong class="c26-emp-card-title">Dev &amp; Ops</strong>
      <span class="c26-emp-card-line"><svg></svg> Plaza, La Habana</span></a></li>`
    const [r] = parseCubisimaCards(html, "https://www.cubisima.com", now)
    expect(r).toMatchObject({ title: "Dev & Ops", company: null, location: "Plaza, La Habana", date: "2026-12-26" })
  })

  test("the empty-results page yields no cards but carries the empty marker", () => {
    expect(parseCubisimaCards(empty)).toHaveLength(0)
    expect(hasEmptyResultsMarker(empty)).toBe(true)
    expect(hasEmptyResultsMarker(fixture)).toBe(false)
  })

  test("the legacy div.card markup is not mistaken for cards", () => {
    const legacy = `<div class="card job-listing" id="40161!1"><h5 class="card-title">Técnico</h5></div>`
    expect(parseCubisimaCards(legacy)).toHaveLength(0)
    expect(hasEmptyResultsMarker(legacy)).toBe(false)
  })
})

describe("cubisima search — jobage filter", () => {
  const now = new Date("2026-12-26T15:00:00Z")
  const base = { id: "1!1", title: "x", company: null, location: null, dateLabel: null, url: "", publicUrl: null, description: null }
  test("keeps recent offers, drops old and undated ones", () => {
    expect(isWithinJobAge({ ...base, date: "2026-12-20" }, 14, now)).toBe(true)
    expect(isWithinJobAge({ ...base, date: "2026-12-12" }, 14, now)).toBe(true)
    expect(isWithinJobAge({ ...base, date: "2026-12-11" }, 14, now)).toBe(false)
    expect(isWithinJobAge({ ...base, date: null }, 14, now)).toBe(false)
    expect(isWithinJobAge({ ...base, date: null }, undefined, now)).toBe(true)
  })
})

describe("cubisima helper — detail API mapping", () => {
  test("maps the JSON payload into a readable detail", () => {
    const detail = parseCubisimaJob(
      {
        data: {
          Plaza: "Técnico A en Gestión de Recursos Humanos",
          CodigoEntidad: "Onat La Habana.",
          CodigoEmpleoMunicipio: "Centro Habana",
          CodigoEmpleoProvincia: "La Habana",
          Fecha: "2026-11-14 04:38:39.000",
          Detalles: "We&#8217;re hiring <b>devs</b>.",
          Requisitos: "-",
          Experiencia: "Recursos laborales",
          SalarioText: "6820 CUP",
          Horario: "8:00 am a 5:30 pm",
          Contacto: "José Raúl",
          Correo: "jose@example.com",
        },
      },
      "https://www.cubisima.com/empleos/empleo-api/40161!1",
    )

    expect(detail.title).toBe("Técnico A en Gestión de Recursos Humanos")
    expect(detail.company).toBe("Onat La Habana.")
    expect(detail.location).toBe("Centro Habana, La Habana")
    expect(detail.date).toBe("2026-11-14 04:38:39.000")
    expect(detail.description).toContain("We’re hiring devs.")
    expect(detail.description).toContain("Experiencia:\nRecursos laborales")
    expect(detail.description).toContain("Salario: 6820 CUP")
    expect(detail.description).toContain("Contacto:\nJosé Raúl\njose@example.com")
    expect(detail.description).not.toContain("Requisitos")
  })
})
