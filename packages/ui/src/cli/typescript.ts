import { createRequire } from "node:module";
import { join } from "node:path";
import type * as TS from "typescript";

export type TypeScript = typeof TS;

export const MISSING_TYPESCRIPT =
	"migrate needs typescript 5 or 6, 7 has no JS API (bun add -d typescript@6)";

/**
 * `typescript` is an optional peer that the codemod parses with. It is looked up in the
 * project first (`bunx` runs the CLI from a cache directory that cannot see the project's
 * node_modules), then next to the CLI. `null` when neither has it. TypeScript 7 has no JS API: with it every file
 * was skipped and the run said there was nothing to rewrite (#2204), so it counts as absent.
 */
export function loadTypescript(cwd: string): TypeScript | null {
	for (const from of [join(cwd, "noop.js"), import.meta.url]) {
		try {
			const ts: Partial<TypeScript> = createRequire(from)("typescript");
			if (ts.createSourceFile) return ts as TypeScript;
		} catch {}
	}
	return null;
}
