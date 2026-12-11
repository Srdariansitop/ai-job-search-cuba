# Search Queries for Job Scraper

<!-- SETUP: Customize these queries based on your skills, target roles, and location -->

## Installed portal CLIs (primary for `/scrape`)

`/scrape` discovers every portal skill under `.agents/skills/*/SKILL.md` and runs its CLI first. Shipped CLIs include `linkedin-search`, `buscopincha-search`, and `cubadevjobs-search`; any skill you add with `/add-portal` is included the same way. You do **not** need a matching `site:` line below for those CLIs to run.

The `site:` query templates in this file are the **WebSearch fallback** — for portals without a CLI, company career pages, or when a CLI fails.

## Search Sites

Primary (your market's job boards - scaffold one with `/add-portal`):
- **cubisima.com/empleos** - Cubisima Empleos (Cuba); also covered by `cubisima-search` CLI
- **cubajobs.net** - CubaJobs (Cuba & Remote); also covered by `cubajobs-net-search` CLI
- **linkedin.com/jobs** - LinkedIn job listings (filter: Cuba / Havana / Remote); also covered by `linkedin-search` CLI
- **cucoders.dev/empleos** - CuCoders / Cuban Dev Jobs (Cuba); also covered by `cubadevjobs-search` CLI
- **buscopincha.com/jobs** - BuscoPincha job offers (Cuba); also covered by `buscopincha-search` CLI
- **himalayas.app** - Himalayas remote tech jobs (Worldwide / Cuba); also covered by `himalayas-search` CLI

Secondary (company career pages via Google):
- Direct Google searches with `site:` filters for known target companies

## Query Categories

Queries are grouped by priority. Each query should be combined with your location terms (e.g. your city, region, or metro area) where the site supports it.

### Priority 1: Backend Developer / Software Engineer

These match your strongest and most desired career direction.

```
site:cubisima.com/empleos "desarrollador" La Habana
site:cubisima.com/empleos "programador" La Habana
site:linkedin.com/jobs "Backend Developer" Cuba
site:linkedin.com/jobs "Software Engineer" Cuba
```

### Priority 2: Domain Expertise (NestJS, Python, TypeScript, C#, Microservices)

These match your domain expertise.

```
site:cucoders.dev/empleos "NestJS" Cuba
site:cucoders.dev/empleos "Python" Cuba
site:cucoders.dev/empleos "TypeScript" Cuba
site:linkedin.com/jobs "NestJS"
site:linkedin.com/jobs "Python backend"
```

### Priority 3: Adjacent Role Type (Full Stack, API Developer)

Adjacent roles you could pivot into.

```
site:cubisima.com/empleos "full stack" La Habana
site:cucoders.dev/empleos "Node.js" Cuba
```

### Priority 4: Broader Technical / Consulting

Wider net for general technical roles.

```
site:cucoders.dev/empleos "developer" Cuba
site:cubajobs.net "developer"
```

### Cuba-specific web searches

Use these as fallback when the Cuban portal CLIs fail or when you need pages not
covered by their listing scans:

```
site:cucoders.dev/empleos "Backend" Cuba
site:cucoders.dev/empleos Python remoto
site:cucoders.dev/empleos NestJS Cuba
site:buscopincha.com/jobs "desarrollador" La Habana
site:buscopincha.com/jobs programador La Habana
```

### Junior / entry-level category (English queries)

These are optimized for Himalayas search via the `--seniority junior` flag and local token matching:

```
junior backend developer
junior software engineer
junior python developer
junior typescript developer
jr backend engineer
```

Use these as `-q` search terms or with the `--seniority junior` flag to surface entry-level remote positions.

CuCoders carries software, data, design, marketing, sales, and remote roles.
BuscoPincha is primarily a services directory with a small `/jobs` section and no
publication dates; flag those results as "date unknown".

## Location Filter

When evaluating results, verify the job location is within reasonable commute distance from your home. Define acceptable areas:
- Havana (La Habana) and surrounding areas
- Remote (worldwide / Cuba-accessible)

## Date Filter

Only include jobs posted within the last 14 days, or with an application deadline that has not yet passed. If a posting date cannot be determined, include it but flag as "date unknown".

CuCoders exposes listing dates, so `--jobage` works there. BuscoPincha's public API does not expose a publication date; include those results only with the "date unknown" flag unless the user asks for all offers.

## Adapting Queries

If the user specifies a focus area, select queries from the matching category and also generate 2-3 custom queries for that focus. For example:
- "/scrape [focus_area]" -> relevant category queries + custom focus-specific queries
