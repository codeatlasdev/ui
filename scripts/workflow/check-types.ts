/**
 * `bun run check:types`: `bun --check` over tests, scripts and configs. The site imports the package from its `dist/`,
 * which a fresh worktree does not have: say so instead of leaving a list of "Cannot find module" (#2156).
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { cli } from "../lib/cli.ts";
import { run } from "../lib/proc.ts";

cli({ usage: "usage: bun run check:types   type-check tests, scripts and configs (bun --check)" });

const ROOT = join(import.meta.dir, "../..");
const { code } = run("bun", ["--check"], { cwd: ROOT, inherit: true, check: false });
if (code !== 0 && !existsSync(join(ROOT, "packages/ui/dist/index.d.ts")))
	console.error(
		"\npackages/ui/dist is missing, so `@codeatlasdev/ui` cannot be found. Build it once, then check again:\n  bun run build:pkg && bun run check:types"
	);
process.exit(code);
