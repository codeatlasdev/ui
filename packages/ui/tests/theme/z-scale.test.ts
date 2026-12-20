import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// #1108: a layer that floats over the page (nav, sticky bar, drawer, modal, toast, tooltip) takes its
// z-index from the --ca-z-* scale in tokens.css, so two of them never fight. A literal is only for
// stacking inside one component (avatars of a group, a pinned table header): at most 9.
const lib = fileURLToPath(new URL("../../src/lib/", import.meta.url));

function* sheets(dir: string): Generator<string> {
	for (const name of readdirSync(dir)) {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) yield* sheets(path);
		else if (/\.(svelte|css)$/.test(name) && !name.endsWith(".test.svelte")) yield path;
	}
}

describe("z-index scale (#1108)", () => {
	it("no stylesheet uses a literal z-index above local stacking", () => {
		const off: string[] = [];
		for (const file of sheets(lib))
			for (const m of readFileSync(file, "utf8").matchAll(/z-index:\s*(-?\d+)/g))
				if (Number(m[1]) > 9) off.push(`${file.slice(lib.length)}: z-index ${m[1]}`);
		expect(off).toEqual([]);
	});
});
