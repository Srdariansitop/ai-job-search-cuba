---
name: telegram-search
version: 1.0.0
description: >
  Search job offers and professional listings from public Telegram channels and groups
  (such as @cubanjobs, @cucodersjobs) via Telegram's public web preview pages (t.me/s/...).
  No API key or authentication required. Trigger phrases: telegram job search, canal telegram empleos,
  cubanjobs telegram, cucoders telegram, telegram jobs cuba.
context: fork
enabled: true
allowed-tools: Bash(bun run .agents/skills/telegram-search/cli/src/cli.ts *)
---

# Telegram Public Channel Search Skill

Search job offers published in public Telegram channels and groups (e.g. `cubanjobs`, `cucodersjobs`) via Telegram's public web preview (`https://t.me/s/<channel>`). Reads use public HTML: no authentication, no API key, and **zero runtime dependencies** beyond `bun`.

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
- `--channel <name>` / `-c <name>` — Telegram public channel name or username (e.g. `cubanjobs`, `cucodersjobs`). Default: `cubanjobs`.
- `--query <text>` / `-q <text>` — filters title, message content, and keywords locally. Case- and accent-insensitive; all terms must match.
- `--jobage <days>` — only offers posted within the last N days. Default: 14.
- `--limit <n>` / `-n <n>` — maximum results after filtering. Default 25.
- `--format json|table|plain` — default `json`.

### Usage examples

```bash
# Search python or backend offers in cubanjobs channel posted in the last 14 days
bun run .agents/skills/telegram-search/cli/src/cli.ts search -c cubanjobs -q "backend" --jobage 14 --format table

# Search junior roles in table format
bun run .agents/skills/telegram-search/cli/src/cli.ts search -c cubanjobs -q "junior" --format table
```

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default; programmatic use, includes full message content |
| `table` | Quick scanning of title, company, date, and link |
| `plain` | Reading messages in text format |

Search JSON is `{ "meta": { "count", "channel", "total", "fetched" }, "results": [...] }`.
Every result carries `id`, `title`, `company`, `location`, `date`, `url`, `description`, `salary`, `tags`, and `employment_type`.
