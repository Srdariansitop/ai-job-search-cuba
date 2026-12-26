#!/usr/bin/env bun
import { runSearch, type SearchOpts } from "./commands/search.js"
import { writeError } from "./helpers.js"

interface Flags {
  _: string[]
  [key: string]: string | boolean | string[]
}

const ALIASES: Record<string, string> = { q: "query", n: "limit", c: "channel" }

function parseFlags(argv: string[]): Flags {
  const flags: Flags = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const argument = argv[i]
    if (!argument.startsWith("-")) {
      flags._.push(argument)
      continue
    }
    const key = ALIASES[argument.replace(/^-+/, "")] ?? argument.replace(/^-+/, "")
    const next = argv[i + 1]
    if (next !== undefined && !next.startsWith("-")) {
      flags[key] = next
      i++
    } else {
      flags[key] = true
    }
  }
  return flags
}

function stringFlag(value: string | boolean | string[] | undefined, whenBare?: string): string | undefined {
  if (typeof value === "string") return value
  if (value === true) return whenBare
  return undefined
}

function integerFlag(
  name: string,
  value: string | boolean | string[] | undefined,
  options: { min: number; max?: number; optional?: boolean },
): number | null | undefined {
  if (value === undefined) return options.optional ? undefined : null
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    writeError(`--${name} must be an integer, got "${String(value)}"`, "BAD_ARG")
    return null
  }
  const parsed = Number.parseInt(value, 10)
  if (parsed < options.min) {
    writeError(`--${name} must be >= ${options.min}, got ${parsed}`, "BAD_ARG")
    return null
  }
  if (options.max !== undefined && parsed > options.max) {
    writeError(`--${name} must be <= ${options.max}, got ${parsed}`, "BAD_ARG")
    return null
  }
  return parsed
}

async function main() {
  const args = process.argv.slice(2)
  const command = args[0]
  const flags = parseFlags(args.slice(1))

  if (!command || command === "help" || flags.help || flags.h) {
    process.stdout.write(`Usage:
  telegram-search search --channel <name> [options]

Commands:
  search    Search public channel messages

Options:
  -c, --channel <name>   Telegram channel name (default: CuCodersJobs)
  -q, --query <text>     Keyword search filter
  -n, --limit <n>        Max results (default: 25)
  --jobage <days>        Filter posts within N days (default: 14)
  --format <fmt>         Output format: json, table, plain (default: json)
  -h, --help             Show help
\n`)
    process.exit(0)
  }

  if (command !== "search") {
    writeError(`Unknown command "${command}". Use "search".`, "UNKNOWN_COMMAND")
    process.exit(1)
  }

  const channel = stringFlag(flags.channel) ?? "CuCodersJobs"
  const query = stringFlag(flags.query)
  const limit = integerFlag("limit", flags.limit, { min: 1, max: 100 }) ?? 25
  const jobage = integerFlag("jobage", flags.jobage, { min: 1, max: 365 }) ?? 14
  const formatRaw = stringFlag(flags.format) ?? "json"

  if (limit === null || jobage === null) {
    process.exit(1)
  }

  if (formatRaw !== "json" && formatRaw !== "table" && formatRaw !== "plain") {
    writeError(`--format must be "json", "table", or "plain", got "${formatRaw}"`, "BAD_ARG")
    process.exit(1)
  }

  const opts: SearchOpts = {
    channel,
    query,
    limit,
    jobage,
    format: formatRaw,
  }

  try {
    const exitCode = await runSearch(opts)
    process.exit(exitCode)
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e))
    const code = (e as any).code ?? "SEARCH_ERROR"
    writeError(err.message, code)
    process.exit(1)
  }
}

main()
