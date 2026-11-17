import { describe, test, expect } from "bun:test"
import {
  buildCubisimaSearchUrl,
  cleanHtml,
  extractGuid,
  parseCubisimaCards,
  parseCubisimaJob,
} from "../src/helpers"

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

describe("cubisima helper — card parsing", () => {
  const html = `
    <div id="scrollableJobs">
      <div class="card job-listing mb-3 rounded text-left border shadow-sm" id="40161!1">
        <div class="card-body p-3">
          <span class="text-muted small"><i class="far fa-clock me-1"></i> Hoy &middot; <i class="far fa-eye me-1"></i> 11</span>
          <h5 class="card-title mb-2">T&eacute;cnico &quot;A&quot;</h5>
          <div class="text-muted small mb-2">
            <div class="mb-1"><i class="fas fa-building me-1"></i> <span class="fw-bold text-dark">Onat La Habana.</span></div>
            <div><i class="fas fa-map-marker-alt me-1"></i> Centro Habana, La Habana</div>
          </div>
          <div><span class="badge"><i class="fas fa-file-contract me-1"></i> Tiempo completo</span></div>
        </div>
      </div>
      <div class="card job-listing mb-3" id="40158!1">
        <div class="card-body p-3">
          <span class="text-muted small"><i class="far fa-clock me-1"></i> Ayer &middot; <i class="far fa-eye me-1"></i> 4</span>
          <h5 class="card-title">Dulcero</h5>
          <div class="text-muted small mb-2">
            <div class="mb-1"><i class="fas fa-building me-1"></i> <span class="fw-bold text-dark">Boutique Hotel Zafira</span></div>
            <div><i class="fas fa-map-marker-alt me-1"></i> La Habana Vieja, La Habana</div>
          </div>
        </div>
      </div>
    </div>
  `

  test("extracts real offers including nested divs", () => {
    const results = parseCubisimaCards(html)
    expect(results).toHaveLength(2)
    expect(results[0]).toMatchObject({
      id: "40161!1",
      title: 'Técnico "A"',
      company: "Onat La Habana.",
      location: "Centro Habana, La Habana",
      date: "Hoy",
      url: "https://www.cubisima.com/empleos/empleo-api/40161!1",
    })
    expect(results[1]).toMatchObject({
      id: "40158!1",
      title: "Dulcero",
      company: "Boutique Hotel Zafira",
      location: "La Habana Vieja, La Habana",
      date: "Ayer",
    })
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
