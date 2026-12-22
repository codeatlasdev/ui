#!/usr/bin/env node
/**
 * codeatlas-ui: project setup and migration.
 *
 *   bunx @codeatlasdev/ui <command> --help
 *
 * `init` is a dry run unless `--write` is passed: it reports the files it would create and prints a
 * unified diff of the change it proposes to existing ones. Files that already exist are never
 * overwritten wholesale.
 *
 * The commands live in src/cli/main/ (spec/: what each command takes; one module per group); this file only runs them.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { run } from "../src/cli/main/run.ts";

// Built to dist/bin/codeatlas-ui.js: the manifests (components.json, parts.json) sit one level up, in dist/.
const dist = join(dirname(fileURLToPath(import.meta.url)), "..");
process.exit(await run(process.argv.slice(2), { dist }));
