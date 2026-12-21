#!/usr/bin/env node
/**
 * codeatlas-ui: project setup and migration.
 *
 *   bunx @codeatlasdev/ui init [--write] [--dir <path>] [--with lint,e2e,pwa] [--agents claude,codex,omp,cursor,gemini,copilot,opencode|auto]
 *   bunx @codeatlasdev/ui lint [paths...]
 *   bunx @codeatlasdev/ui check [files...] [--changed] [--baseline] [--format text|json|agent] [--emit claude|codex|cursor|gemini|copilot|omp] [--dir <path>]
 *   bunx @codeatlasdev/ui migrate [--from <major> --to <major>] [--report json|md] [--write] [--strict] [--ack <id,...>] [paths...]
 *   bunx @codeatlasdev/ui migrate-react [--write] [paths...]
 *   bunx @codeatlasdev/ui doctor [--fix] [--dir <path>] [--agents]
 *   bunx @codeatlasdev/ui compare <urlA> <urlB> [--selector <css,...>] [--viewport 390,1280] [--props <list>] [--tolerance <px>]
 *   bunx @codeatlasdev/ui tokens import <css|json> [--map <json>] [--out <file>] [--force] [--strict]
 *   bunx @codeatlasdev/ui tokens export --format dart [--theme <file>] [--brand <file>] [--out <file>] [--check]
 *   bunx @codeatlasdev/ui brand [--theme <file>] [--mark <svg>] [--out <dir>] ...
 *   bunx @codeatlasdev/ui theme check [--theme <file>] [--tokens <json>] [--dir <path>]
 *   bunx @codeatlasdev/ui workarounds [--strict] [--pending] [paths...]
 *   bunx @codeatlasdev/ui pick [ids...] [--url <gallery>] [--timeout <seconds>]
 *   bunx @codeatlasdev/ui audit <url> [routes...] [--viewports 360,390,768,1280] [--schemes light,dark] [--format text|json|sarif] [--baseline <file>] [--out <dir>] [--storage-state <file>] [--header 'K: V'] [--login <script>] [--runtime-allow <text>]
 *   bunx @codeatlasdev/ui audit compare <a/report.json> <b/report.json> [--json]
 *
 * `init` is a dry run unless `--write` is passed: it reports the files it would create and prints a
 * unified diff of the change it proposes to existing ones. Files that already exist are never
 * overwritten wholesale.
 *
 * The commands live in src/cli/main/ (argument parsing, HELP, one module per group); this file only runs them.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { run } from "../src/cli/main/run.ts";

// Built to dist/bin/codeatlas-ui.js: the manifests (components.json, parts.json) sit one level up, in dist/.
const dist = join(dirname(fileURLToPath(import.meta.url)), "..");
process.exit(await run(process.argv.slice(2), { dist }));
