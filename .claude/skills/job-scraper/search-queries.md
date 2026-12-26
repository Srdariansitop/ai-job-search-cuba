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
- **getonbrd.com** - Get On Board tech jobs (LatAm / remote); also covered by `getonbrd-search` CLI
- **t.me/s/CuCodersJobs** - Telegram job channels with a public preview; covered by `telegram-search` CLI

Secondary (company career pages via Google):
- Direct Google searches with `site:` filters for known target companies

## Per-portal CLI strategy

Checked 2026-12-26. Each portal behaves differently; use these invocations instead of one generic query loop.

| Portal | How to call it | Why |
|---|---|---|
| `cubisima-search` | `-q programador`, `-q informatico`, `-q desarrollador`, each with `--jobage 14` | Keyword search is relevance-ordered and mixes in offers years old; without `--jobage` most hits are stale. |
| `cubajobs-net-search` | **No `-q`**: `search --limit 100`, then filter title + description locally with `program\|desarroll\|inform\|TIC\|software\|web\|sistemas\|developer` (case-insensitive) | The whole listing is small (~35 offers) and the site search is literal: "informatico" does not find "Infórmaticas". |
| `himalayas-search` | `-q "<term>" --jobage 14` for terms like `backend`, `python`, `typescript`, `node`; add `--seniority junior` for the junior queries below | `-q` uses the server-side worldwide search; without `-q` the general feed is almost all country-restricted. |
| `getonbrd-search` | `-q backend`, `-q python`, `-q typescript`, each with `--jobage 14` | Keeps `fully_remote` only by default. Run `detail` on shortlisted offers and keep only `cuba_eligible: true` (or `null`, flagged): many remote offers restrict applicants to a LatAm country list. |
| `cubadevjobs-search` | `--jobage 14` (optionally `-q`) | Works; CuCoders has posted nothing since 2026-11-27, so 0 results can be genuine. |
| `telegram-search` | default channel `CuCodersJobs` `--jobage 14`; optionally `-c RemoteJobsLatam -q developer --jobage 14` | `cubanjobs` has no public preview (`NO_PUBLIC_PREVIEW`); do not call it. |
| `linkedin-search` | **Low priority.** `-q "<term>" -l "Latin America" --remote remote --jobage 14` | `-l "Remote"` / `"Worldwide"` return local jobs in Korea, India, Singapore...; `-l "Cuba"` returns 0. `"Latin America"` is less noisy but results are still country-local: keep only postings that say worldwide / LatAm-remote and do not exclude Cuba. |

A CLI exiting `1` with `PARSE_ERROR` or `NO_PUBLIC_PREVIEW` means the portal is broken for this run, not that it has no jobs: report it in the health summary and use the WebSearch fallback for that portal.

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

These are for Himalayas' server-side search combined with the `--seniority junior` flag (which reads both the job's seniority field and its title):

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

CuCoders, Cubisima, Himalayas, Get On Board and Telegram expose dates, so `--jobage` works there (Cubisima dates are approximate: "Hace 2 semanas" becomes 14 days ago). BuscoPincha's public API does not expose a publication date; include those results only with the "date unknown" flag unless the user asks for all offers.

## Adapting Queries

If the user specifies a focus area, select queries from the matching category and also generate 2-3 custom queries for that focus. For example:
- "/scrape [focus_area]" -> relevant category queries + custom focus-specific queries
