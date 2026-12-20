import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

// #1071: `@codeatlasdev/ui/testing/audit` is imported by browser bundles (the pure verdict, the detectors),
// so nothing it reaches may import a Node builtin. What reads or writes files is `testing/audit/node`.

const LIB = join(import.meta.dir, "../../src/lib/testing");
// `from "x"`, a bare `import "x"`, and `import("x")`.
const IMPORT =
	/(?:import|export)\s[^;]*?from\s*["']([^"']+)["']|import\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

/** Every specifier reached from `entry`, following relative imports (`./x.js` is `./x.ts` in src). */
function reach(entry: string): { file: string; spec: string }[] {
	const seen = new Set<string>();
	const out: { file: string; spec: string }[] = [];
	const visit = (file: string) => {
		if (seen.has(file)) return;
		seen.add(file);
		const text = readFileSync(file, "utf8");
		for (const m of text.matchAll(IMPORT)) {
			const spec = m[1] ?? m[2] ?? m[3];
			out.push({ file: file.replace(`${LIB}/`, ""), spec });
			if (!spec.startsWith(".")) continue;
			const base = join(dirname(file), spec.replace(/\.js$/, ""));
			const next = [".ts", ".svelte.ts", "/index.ts"].map((e) => base + e).find(existsSync);
			if (next) visit(next);
		}
	};
	visit(join(LIB, entry));
	return out;
}

const node = (r: { spec: string }[]) => r.filter((x) => /^node:/.test(x.spec) || x.spec === "bun");

describe("testing/audit is browser-safe", () => {
	it("imports no node: builtin, directly or through a relative import", () => {
		const reached = reach("audit.ts");
		expect(reached.length).toBeGreaterThan(3);
		expect(node(reached)).toEqual([]);
	});

	it("the Node entry is where the file access lives, and the walk can see it", () => {
		expect(node(reach("audit-node.ts")).map((x) => x.spec)).toContain("node:fs");
	});

	it("the Node entry exports defineAudit and the browser entry does not", () => {
		expect(readFileSync(join(LIB, "audit-node.ts"), "utf8")).toContain("define-audit.js");
		expect(readFileSync(join(LIB, "audit.ts"), "utf8")).not.toContain("define-audit");
	});
});
