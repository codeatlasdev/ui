import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
	buildManifest,
	buildParts,
	componentMarkdown,
	extractDataAttributes,
	extractStyling,
	partsMarkdown,
} from "../scripts/build-manifest.ts";

const LIB = join(import.meta.dir, "../src/lib");
const manifest = buildManifest();
const styling = (name: string) => manifest.components.find((c) => c.name === name)?.styling;

describe("styling contract (#381)", () => {
	it("splits stable parts from internal ones by the ca-x- prefix and @keyframes names", () => {
		const s = extractStyling(
			`.ca-box { color: red }
			.ca-box--dense { gap: 0 }
			.ca-box__x-hint { opacity: 0 }
			.ca-x-measure { position: absolute }
			@keyframes ca-box-in { from { opacity: 0 } }
			.ca-box { animation: ca-box-in 1s }`,
			""
		);
		expect(s.parts.filter((p) => p.stable).map((p) => p.name)).toEqual([
			"ca-box",
			"ca-box--dense",
			"ca-box__x-hint",
		]);
		expect(s.parts.filter((p) => !p.stable).map((p) => p.name)).toEqual([
			"ca-box-in",
			"ca-x-measure",
		]);
	});

	it("lists component-scoped variables the component declares or reads, never global tokens", () => {
		const s = extractStyling(
			`.ca-card { padding: var(--ca-card-padding); gap: var(--ca-card-gap, var(--ca-space-4)); }`,
			"",
			new Set(["--ca-card-padding", "--ca-space-4"])
		);
		expect(s.variables).toEqual(["--ca-card-gap"]);
	});

	it("reads data-* hooks only when the component CSS selects them, with their values", () => {
		expect(
			extractDataAttributes(
				`.ca-progress[data-size='sm'] { a: b } .ca-progress[data-size="md"] { a: b } .ca-x[data-open] { a: b }`
			)
		).toEqual([
			{ name: "data-open", values: [] },
			{ name: "data-size", values: ["md", "sm"] },
		]);
	});

	it("puts Button's real hooks in the manifest and keeps Spinner arcs out of it", () => {
		const btn = styling("Button");
		expect(btn?.parts.map((p) => p.name)).toContain("ca-btn__trailing");
		expect(btn?.parts.find((p) => p.name === "ca-btn--filled")?.stable).toBe(true);
		expect(btn?.parts.map((p) => p.name)).not.toContain("ca-spinner__arc");
	});

	it("keeps the component-scoped variables of Card and Progress", () => {
		expect(styling("Card")?.variables).toContain("--ca-card-gap");
		expect(styling("Progress")?.data).toEqual([{ name: "data-size", values: ["lg", "md", "sm"] }]);
	});

	it("never lists a variable that is a global token, and never an unstable part as stable", () => {
		const tokens = new Set(
			[...readFileSync(join(LIB, "styles/tokens.css"), "utf8").matchAll(/(--ca-[\w-]+)\s*:/g)].map(
				(m) => m[1]
			)
		);
		for (const c of manifest.components) {
			for (const v of c.styling?.variables ?? [])
				expect(tokens.has(v), `${c.name} ${v}`).toBe(false);
			for (const p of c.styling?.parts ?? [])
				if (p.name.startsWith("ca-x-")) expect(p.stable, `${c.name} ${p.name}`).toBe(false);
		}
	});

	it("keeps `classes` equal to the stable parts, so nothing that read it breaks", () => {
		for (const c of manifest.components)
			expect(
				c.styling?.parts.filter((p) => p.stable).map((p) => p.name),
				c.name
			).toEqual(c.classes);
	});

	it("fails when a documented stable part is no longer applied by any markup or script in the lib", () => {
		// Selectors alone do not make a hook: a class must be written outside CSS (markup, a class helper,
		// a template string). Shared sheets (dialog.css) are applied by another component, hence repo-wide.
		const applied = appliedIndex();
		const missing = manifest.components.flatMap((c) =>
			c.styling.parts
				.filter((x) => x.stable && !isApplied(x.name, applied))
				.map((x) => `${c.name} .${x.name}`)
		);
		expect(missing).toEqual([]);
	});

	it("publishes parts.json and a markdown section with the stable/internal flag", () => {
		const parts = buildParts(manifest);
		const btn = parts.components.find((c) => c.name === "Button");
		expect(btn?.parts.some((p) => p.name === "ca-btn" && p.stable)).toBe(true);
		expect(partsMarkdown(manifest)).toContain("`ca-btn--filled`");
		expect(
			componentMarkdown(manifest.components.find((c) => c.name === "Button") as never)
		).toContain("Parts: ");
	});
});

/** The `ca-` words that markup or script under `src/lib` writes, read once: sorted for prefix lookups, plus the
 * static stems an interpolation completes (`ca-btn--{variant}`, `ca-x--${v}`). Only a `.svelte`/`.ts` source that
 * mentions `ca-` can apply a part, with `<style>` blocks and comments removed (a selector is not an application);
 * tests and Matrix files are skipped. Scanning the whole lib per part was quadratic (#1526), and every word of a
 * 5 MB tree went into the index and timed out under load (#1648). */
function appliedIndex() {
	const words = new Set<string>();
	const stems = new Set<string>();
	const word = /(?<![A-Za-z0-9_-])ca-[A-Za-z0-9_-]*/g;
	const stem = /(?<![A-Za-z0-9_-])(ca-[A-Za-z0-9_-]*)(?=\{|\$\{)/g;
	const walk = (dir: string) => {
		for (const e of readdirSync(dir, { withFileTypes: true })) {
			const path = join(dir, e.name);
			if (e.isDirectory()) walk(path);
			else if (/\.(svelte|ts)$/.test(e.name) && !/\.test\.|Matrix/.test(e.name)) {
				const raw = readFileSync(path, "utf8");
				if (!raw.includes("ca-")) continue;
				const text = raw.replace(/<style[\s\S]*?<\/style>/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
				for (const m of text.matchAll(word)) words.add(m[0]);
				for (const m of text.matchAll(stem)) stems.add(m[1] as string);
			}
		}
	};
	walk(LIB);
	return { words: [...words].sort(), stems };
}

/** True when `name` starts an applied word, or its static stem precedes an interpolation. */
function isApplied(name: string, { words, stems }: ReturnType<typeof appliedIndex>): boolean {
	let lo = 0;
	let hi = words.length;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		if ((words[mid] as string) < name) lo = mid + 1;
		else hi = mid;
	}
	if (words[lo]?.startsWith(name)) return true;
	const candidates = [name.replace(/[A-Za-z0-9]+$/, ""), name.match(/^(.*?(?:--|__))[^-_]/)?.[1]];
	return candidates.some((s) => !!s && s.length > 3 && stems.has(s));
}
