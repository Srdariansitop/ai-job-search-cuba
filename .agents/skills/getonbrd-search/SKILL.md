---
name: getonbrd-search
version: 2.0.0
description: >
  Search tech job offers and remote opportunities across Latin America and global markets published on
  Get On Board (getonbrd.com). Use it for tech employment searches, remote software engineering roles,
  frontend, backend, data, and product positions.
  Trigger phrases: get on board, getonbrd, getonbrd-search, empleo tech latinoamerica, trabajo remoto get on board,
  remote tech jobs getonbrd, ofertas de empleo getonbrd.
context: fork
enabled: true
allowed-tools: Bash(bun run .agents/skills/getonbrd-search/cli/src/cli.ts *)
---

# Get On Board Search Skill

Search tech job offers from **[Get On Board](https://www.getonbrd.com)**, a leading technology job board in Latin America and remote markets.

Search uses Get On Board's public JSON API (`/api/v0/search/jobs`); `detail` reads the schema.org `JobPosting` JSON-LD embedded in the public offer page (the API's `/api/v0/jobs/<id>` requires authentication). No API key, and **zero runtime dependencies** beyond `bun`.

Search returns `id`, `title`, `company`, `location`, ISO `date`, `url`, `description`, `remote_modality`, `seniority`, `modality`, `category` and `salary`. By default only `fully_remote` offers are kept: `remote_local` means remote **only from the company's country** (e.g. "Chile remoto local") and is not workable from Cuba.

`detail` adds `eligible_countries` and `cuba_eligible` (`true`/`false`, or `null` when the offer does not list countries). Many fully remote offers still restrict applicants to a list of LatAm countries: check `cuba_eligible` before recommending one.

## Errors

- `PARSE_ERROR` (exit 1): the API answered with an unexpected shape, or an unfiltered search returned no jobs: the API changed.
- `HTTP_ERROR` / `NETWORK_ERROR` (exit 1): the site is down or unreachable.

## When to use this skill

- Find tech jobs in Latin America and global remote software engineering roles.
- Scan listings by keywords.
- Fetch detail on a specific job offer from `getonbrd.com`.

## Commands

### Search job listings

```bash
bun run .agents/skills/getonbrd-search/cli/src/cli.ts search [-q "<keywords>"] [--limit <n>] [--jobage <days>] [--any-modality] [--format json|table|plain]
```

- `--jobage <days>` — only offers published within the last N days.
- `--any-modality` — also keep `remote_local`, `hybrid` and on-site offers.

### Fetch job detail

```bash
bun run .agents/skills/getonbrd-search/cli/src/cli.ts detail <id|url> [--format json|plain]
```

Examples:

```bash
bun run .agents/skills/getonbrd-search/cli/src/cli.ts search -q "python" --limit 10 --format json
bun run .agents/skills/getonbrd-search/cli/src/cli.ts search -q backend --jobage 14 --format table
bun run .agents/skills/getonbrd-search/cli/src/cli.ts detail desarrollador-backend-cloud-lisit-remote --format plain
bun run .agents/skills/getonbrd-search/cli/src/cli.ts detail "https://www.getonbrd.com/jobs/<slug>" --format json
```
