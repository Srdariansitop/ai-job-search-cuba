# Get On Board CLI

Zero-runtime-dependency CLI for searching job listings and fetching details from [Get On Board](https://www.getonbrd.com).

## Installation & Setup

```bash
bun install
```

## Usage

```bash
bun run src/cli.ts search -q "developer" --limit 10 --jobage 14 --format json
bun run src/cli.ts detail "https://www.getonbrd.com/jobs/some-job-slug" --format json
```
