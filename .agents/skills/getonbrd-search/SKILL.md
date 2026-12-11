---
name: getonbrd-search
version: 1.0.0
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

Reads use public HTML and search pages: no authentication, no API key, and **zero runtime dependencies** beyond `bun`.

Search returns title, company, location, date and URL. `detail` reads the full job description so you can evaluate requirements, responsibilities, and application instructions.

## When to use this skill

- Find tech jobs in Latin America and global remote software engineering roles.
- Scan listings by keywords.
- Fetch detail on a specific job offer from `getonbrd.com`.

## Commands

### Search job listings

```bash
bun run .agents/skills/getonbrd-search/cli/src/cli.ts search [-q "<keywords>"] [--limit <n>] [--format json|table|plain]
```

### Fetch job detail

```bash
bun run .agents/skills/getonbrd-search/cli/src/cli.ts detail <url> [--format json|plain]
```

Examples:

```bash
bun run .agents/skills/getonbrd-search/cli/src/cli.ts search -q "python" --limit 10 --format json
bun run .agents/skills/getonbrd-search/cli/src/cli.ts detail "https://www.getonbrd.com/jobs/<slug>" --format json
```
