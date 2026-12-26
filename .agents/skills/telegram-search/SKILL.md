---
name: telegram-search
version: 1.1.0
description: >
  Search job offers and professional listings from public Telegram channels and groups
  (such as @CuCodersJobs, @RemoteJobsLatam) via Telegram's public web preview pages (t.me/s/...).
  No API key or authentication required. Trigger phrases: telegram job search, canal telegram empleos,
  cubanjobs telegram, cucoders telegram, telegram jobs cuba.
context: fork
enabled: true
allowed-tools: Bash(bun run .agents/skills/telegram-search/cli/src/cli.ts *)
---

# Telegram Public Channel Search Skill

Search job offers published in public Telegram channels (e.g. `CuCodersJobs`) via Telegram's public web preview (`https://t.me/s/<channel>`). Only channels with a public web preview can be read: groups and private channels cannot. Reads use public HTML: no authentication, no API key, and **zero runtime dependencies** beyond `bun`.

## Channels

Checked 2026-12-26 (re-check: channels go quiet or close their preview):

| Channel | Preview | Content | Status |
|---|---|---|---|
| `CuCodersJobs` (default) | yes | Cuban dev jobs (CuCoders) | Active, but no posts since 2026-11-27 |
| `RemoteJobsLatam` | yes | Remote jobs paid in USD, many "Worldwide"; mostly non-engineering | Active |
| `remotejobs` | yes | Remote job digests plus tips; mostly US/Americas-restricted | Active, low signal |
| `cubanjobs` | **no** (`t.me/s/` redirects; ~15 600 members, probably a group) | — | Unreadable → `NO_PUBLIC_PREVIEW` |
| `empleocuba4`, `trabajoencuba`, `cubaempleos`, `cubadev` | yes | Cuban job ads | Abandoned (last posts 2023–Feb 2025) |

Only the ~20 most recent posts of a channel are on its preview page.

## Errors

- `NO_PUBLIC_PREVIEW` (exit 1): `t.me/s/<name>` redirects to `t.me/<name>` or has no messages: the chat is a group, a private channel or does not exist. Not readable by this CLI; use another channel or the WebSearch fallback.
- `HTTP_ERROR` / `NETWORK_ERROR` (exit 1): Telegram unreachable.

## When to use this skill

- Find job offers, tech roles, and professional opportunities published in public Telegram channels in Cuba and worldwide.
- Filter by keywords (`--query`), recency (`--jobage`), and channel (`--channel`).
- Export structured results for ranking, tracking, or application workflows.

## Commands

### Search job listings

```bash
bun run .agents/skills/telegram-search/cli/src/cli.ts search --channel "<channel_name>" [-q "<keywords>"] [flags]
```

Key flags:
- `--channel <name>` / `-c <name>` — Telegram public channel name or username (e.g. `CuCodersJobs`, `RemoteJobsLatam`). Default: `CuCodersJobs`.
- `--query <text>` / `-q <text>` — filters title, message content, and keywords locally. Case- and accent-insensitive; all terms must match.
- `--jobage <days>` — only offers posted within the last N days. Default: 14.
- `--limit <n>` / `-n <n>` — maximum results after filtering. Default 25.
- `--format json|table|plain` — default `json`.

### Usage examples

```bash
# Backend offers in the default CuCodersJobs channel posted in the last 14 days
bun run .agents/skills/telegram-search/cli/src/cli.ts search -q "backend" --jobage 14 --format table

# Developer roles in the remote LatAm channel
bun run .agents/skills/telegram-search/cli/src/cli.ts search -c RemoteJobsLatam -q "developer" --jobage 14 --format table
```

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default; programmatic use, includes full message content |
| `table` | Quick scanning of title, company, date, and link |
| `plain` | Reading messages in text format |

Search JSON is `{ "meta": { "count", "channel", "total", "fetched" }, "results": [...] }`.
Results are newest-first. Every result carries `id`, `title`, `company`, `location`, `date`, `url`, `description`, `salary`, `tags`, and `employment_type`.
