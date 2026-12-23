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
const streams = [process.stdout, process.stderr];
// A reader that stops early (`| head`) closes the pipe: the command still ends its work, with its own exit code.
for (const s of streams) s.on("error", () => {});
const code = await run(process.argv.slice(2), { dist });
// A pipe takes 64 KB at a time and `exit` drops what is still waiting: the output ends first (#2755). `end`, not an
// empty `write`: Bun answers that one at once.
await Promise.all(streams.map((s) => new Promise<void>((done) => s.end(done))));
process.exit(code);
