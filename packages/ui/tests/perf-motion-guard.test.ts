import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Glob } from "bun";

// #665: in `data-ca-perf="low"` only opacity and transform move. The kit gets there by giving every
// transition or animation of another property a duration scaled by `--ca-paint-scale` (0 in low).
// This guard fails when a new rule forgets it.

const root = join(import.meta.dir, "../src/lib");
const COMPOSITED = new Set(["opacity", "transform", "translate", "scale", "rotate", "none"]);
/** Stopped by their own low rule (surface.css, navigation-progress.svelte), or driven by scroll, not time. */
const OWN_RULE = new Set([
	"ca-grain-shift",
	"ca-nav-progress",
	"ca-table-scroll-cue",
	"ca-mk-nav-solid",
]);

function split(list: string): string[] {
	const out: string[] = [];
	let depth = 0;
	let cur = "";
	for (const c of list) {
		if (c === "(") depth++;
		if (c === ")") depth--;
		if (c === "," && depth === 0) {
			out.push(cur);
			cur = "";
		} else cur += c;
	}
	out.push(cur);
	return out.map((s) => s.trim()).filter(Boolean);
}

const files = [...new Glob("**/*.{css,svelte}").scanSync(root)]
	.filter((f) => !f.includes(".test."))
	.map((f) => ({ f, src: readFileSync(join(root, f), "utf8") }));

describe("performance mode motion guard (#665)", () => {
	it("every transition of a non-composited property reads the paint scale", () => {
		const bad: string[] = [];
		for (const { f, src } of files)
			for (const m of src.matchAll(/(?<![\w-])transition\s*:\s*([^;{}]+);/g))
				for (const entry of split(m[1])) {
					const prop = entry.split(/\s+/)[0];
					if (COMPOSITED.has(prop) || /(^|\s)0(ms|s)(\s|$)/.test(entry)) continue;
					if (!entry.includes("--ca-paint-")) bad.push(`${f}: ${entry}`);
				}
		expect(bad).toEqual([]);
	});

	it("every animation of a non-composited property reads the paint scale", () => {
		const paintKeyframes = new Set<string>();
		for (const { src } of files)
			for (const m of src.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
				let depth = 1;
				let i = (m.index ?? 0) + m[0].length;
				const start = i;
				while (depth && i < src.length) {
					if (src[i] === "{") depth++;
					if (src[i] === "}") depth--;
					i++;
				}
				const props = [...src.slice(start, i).matchAll(/([a-z-]+)\s*:/g)].map((p) => p[1]);
				if (props.some((p) => !COMPOSITED.has(p))) paintKeyframes.add(m[1]);
			}
		expect(paintKeyframes.size).toBeGreaterThan(4);
		const bad: string[] = [];
		for (const { f, src } of files)
			for (const m of src.matchAll(/(?<![\w-])animation\s*:\s*([^;{}]+);/g))
				for (const entry of split(m[1])) {
					const name = entry.split(/\s+/).find((t) => paintKeyframes.has(t));
					if (name && !OWN_RULE.has(name) && !entry.includes("--ca-paint-"))
						bad.push(`${f}: ${entry}`);
				}
		expect(bad).toEqual([]);
	});
});
