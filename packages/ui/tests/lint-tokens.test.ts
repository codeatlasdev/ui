import { describe, expect, it } from "bun:test";
import {
	BREAKPOINT_WIDTHS,
	checkFocusRatchet,
	focusDebt,
	lintSource,
} from "../scripts/lint-tokens.ts";
import { BREAKPOINTS } from "../src/lib/components/Layout/breakpoints.ts";

const rules = (file: string, src: string) => lintSource(file, src).map((v) => v.rule);

describe("lint-tokens", () => {
	it("flags will-change next to backdrop-filter, with the right line", () => {
		const v = lintSource(
			"styles/surface.css",
			".a {\n  -webkit-backdrop-filter: blur(4px);\n  backdrop-filter: blur(4px);\n}\n.b {\n  will-change: transform;\n}"
		);
		expect(v).toHaveLength(1);
		expect(v[0]).toMatchObject({ rule: "will-change", line: 6 });
	});

	it("ignores will-change when the file has no backdrop-filter, and ignores comments", () => {
		expect(rules("a.css", ".a { will-change: transform; }")).toEqual([]);
		expect(
			rules(
				"styles/surface.css",
				"/* will-change: transform */\n.a { backdrop-filter: blur(1px); }"
			)
		).toEqual([]);
	});

	it("flags will-change in a file that opts into a blur role or .ca-surface (#203)", () => {
		const blurred = '<div data-ca-blur="thick"></div><style>.a { will-change: transform; }</style>';
		expect(rules("A.svelte", blurred)).toEqual(["will-change"]);
		expect(
			rules("A.svelte", '<div class="ca-surface"></div><style>.a { will-change: opacity; }</style>')
		).toEqual(["will-change"]);
		expect(rules("A.svelte", "<div></div><style>.a { will-change: transform; }</style>")).toEqual(
			[]
		);
	});

	it("only reads <style> blocks of a .svelte file", () => {
		expect(
			rules("A.svelte", '<script>const will-change = 1; // 100vh\n</script><div style=""></div>')
		).toEqual([]);
		expect(rules("A.svelte", "<style>.a { height: 100dvh; }</style>")).toEqual(["viewport-unit"]);
	});

	it("flags literal viewport units but allows the token and harness files", () => {
		expect(rules("a.css", ".a { height: 100vh; }")).toEqual(["viewport-unit"]);
		expect(rules("a.css", ".a { min-height: 100svh; }")).toEqual(["viewport-unit"]);
		expect(rules("a.css", ".a { height: var(--ca-vh); width: 100vw; }")).toEqual([]);
		expect(rules("styles/tokens.css", ":root { --ca-vh: 100vh; }")).toEqual([]);
		expect(rules("X.test.svelte", "<style>.a { height: 100vh; }</style>")).toEqual([]);
	});

	it("flags the standard backdrop-filter declared before the prefixed one", () => {
		const bad = ".a {\n  backdrop-filter: blur(1px);\n  -webkit-backdrop-filter: blur(1px);\n}";
		expect(lintSource("styles/surface.css", bad)).toMatchObject([
			{ rule: "backdrop-order", line: 2 },
		]);
		expect(
			rules(
				"styles/surface.css",
				".a { -webkit-backdrop-filter: blur(1px); backdrop-filter: blur(1px); }"
			)
		).toEqual([]);
		// A lone standard declaration is fine; order only matters when both exist.
		expect(rules("styles/surface.css", ".a { backdrop-filter: blur(1px); }")).toEqual([]);
	});

	it("rejects backdrop-filter outside surface.css and materials.css (#203)", () => {
		const css = ".a { -webkit-backdrop-filter: blur(1px); backdrop-filter: blur(1px); }";
		const v = lintSource("components/Chip/Chip.svelte", `<style>\n${css}\n</style>`);
		// the prefixed and the standard declaration are both reported
		expect(v.map((x) => [x.rule, x.line])).toEqual([
			["backdrop-owner", 2],
			["backdrop-owner", 2],
		]);
		expect(v[0]?.message).toContain("data-ca-blur");
		expect(rules("a.css", ".a { backdrop-filter: none; }")).toEqual(["backdrop-owner"]);
		expect(rules("a.css", ".a::backdrop { -webkit-backdrop-filter: blur(4px); }")).toEqual([
			"backdrop-owner",
		]);
		// the two files that own the property
		expect(rules("packages/ui/src/lib/styles/surface.css", css)).toEqual([]);
		expect(rules("packages/ui/src/lib/styles/materials.css", css)).toEqual([]);
		// a different file that merely shares the name is not exempt
		expect(rules("components/Foo/surface.css.svelte", `<style>${css}</style>`)).toEqual([
			"backdrop-owner",
			"backdrop-owner",
		]);
		// prose, comments, custom properties and the role attribute are not declarations
		expect(rules("a.css", "/* backdrop-filter: blur(1px) */ .a { --ca-blur: blur(1px); }")).toEqual(
			[]
		);
		expect(rules("A.svelte", '<div data-ca-blur="thick">backdrop-filter</div>')).toEqual([]);
	});

	it("flags input font-size under 16px unless guarded by max()", () => {
		expect(rules("a.css", "input.x { font-size: 14px; }")).toEqual(["input-font-size"]);
		expect(rules("a.css", ".ca-field textarea { font-size: 15px; }")).toEqual(["input-font-size"]);
		expect(rules("a.css", "input { font-size: max(16px, 1em); }")).toEqual([]);
		expect(rules("a.css", "input { font-size: 16px; }")).toEqual([]);
		expect(rules("a.css", ".label { font-size: 12px; }")).toEqual([]);
	});

	it("flags prose inside svelte-ignore (Svelte reads it as codes and the warning returns)", () => {
		const bad = lintSource(
			"x.svelte",
			"<!-- svelte-ignore a11y_no_noninteractive_tabindex (scroll region) -->\n<div></div>"
		);
		expect(bad.map((x) => [x.rule, x.line])).toEqual([["svelte-ignore", 1]]);
		const ok = lintSource(
			"x.svelte",
			"<!-- why: scroll region -->\n<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->\n<script>\n// svelte-ignore state_referenced_locally\n</script>"
		);
		expect(ok).toEqual([]);
	});

	it("checks svelte-ignore codes in linear time (a long code before prose must not backtrack)", () => {
		const code = "a11y_no_noninteractive_element_interactions_and_more_words";
		const t0 = performance.now();
		const v = lintSource("x.svelte", `<!-- svelte-ignore ${code} (why) -->\n<div></div>`);
		expect(v.map((x) => x.rule)).toEqual(["svelte-ignore"]);
		expect(performance.now() - t0).toBeLessThan(50);
	});

	it("flags width breakpoints outside the shared scale", () => {
		const css =
			"@media (max-width: 767px) {} @media (min-width: 768px) {} @media (max-width: 899.98px) {} @media (min-width: 1200px) {}";
		const v = lintSource("x.css", css).filter((x) => x.rule === "breakpoint");
		expect(v.map((x) => x.message.split(":")[0])).toEqual(["(max-width", "(min-width"]);
		expect(lintSource("x.test.css", css).filter((x) => x.rule === "breakpoint")).toEqual([]);
	});

	// One owner of the scale (#649, #1687): Layout/breakpoints.ts. The lint derives from it (the store: responsive.svelte.test.ts), so a new step is one edit.
	it("the lint takes its scale from breakpoints.ts", () => {
		expect(BREAKPOINT_WIDTHS).toEqual(Object.values(BREAKPOINTS));
	});

	it("a script reads the scale through mediaUp / mediaBelow, never a width it typed (#1687)", () => {
		expect(rules("motion.ts", 'matchMedia("(max-width: 899.98px)")')).toEqual(["media-literal"]);
		expect(rules("A.svelte", "<script>matchMedia('(min-width: 900px)')</script>")).toEqual([
			"media-literal",
		]);
		expect(rules("motion.ts", 'matchMedia(mediaBelow("md"))')).toEqual([]);
		// An inline script ships as written and cannot import: the scale is checked, not the spelling.
		const inline =
			'<script is:inline>if (matchMedia("(max-width: 899.98px)").matches) go();</script>';
		expect(rules("index.astro", inline)).toEqual([]);
	});

	it("flags an off-scale width in a .astro <style> block and in a matchMedia string", () => {
		const astro = "<div/>\n<style>\n@media (max-width: 900px) { .a { gap: 0 } }\n</style>";
		expect(rules("Foo.astro", astro)).toEqual(["breakpoint"]);
		expect(rules("Foo.astro", astro.replace("900px", "899.98px"))).toEqual([]);
		const ts = 'const small = matchMedia("(max-width: 900px)").matches;';
		expect(rules("motion.ts", ts)).toEqual(["breakpoint"]);
		expect(rules("motion.ts", 'matchMedia("(max-width: 899.98px)")')).toEqual(["media-literal"]);
		expect(rules("motion.ts", 'matchMedia("(pointer: coarse)")')).toEqual([]);
		const inline = '<script is:inline>if (matchMedia("(max-width: 900px)").matches) go();</script>';
		expect(rules("index.astro", inline)).toEqual(["breakpoint"]);
	});

	it("allows any width in a container query: it measures a box, not the viewport scale", () => {
		const cq =
			"@container (min-width: 21.5rem) { .a { gap: 0; } } @container card (max-width: 33rem) {}";
		expect(lintSource("x.css", cq).filter((x) => x.rule === "breakpoint")).toEqual([]);
		const mixed = "@media (min-width: 21.5rem) {} @container (min-width: 21.5rem) {}";
		const v = lintSource("x.css", mixed).filter((x) => x.rule === "breakpoint");
		expect(v.map((x) => x.line)).toEqual([1]);
	});

	it("flags --ca-text-disabled used as color outside a disabled selector (#21)", () => {
		const bad = ".a { color: var(--ca-text-disabled); }";
		expect(rules("Foo.svelte", `<style>${bad}</style>`)).toEqual(["text-disabled"]);
		expect(rules("a.css", ".x:disabled { color: var(--ca-text-disabled); }")).toEqual([]);
		expect(rules("a.css", ".x[aria-disabled='true'] { color: var(--ca-text-disabled); }")).toEqual(
			[]
		);
		expect(rules("a.css", ".x[data-disabled] { color: var(--ca-text-disabled); }")).toEqual([]);
		expect(rules("a.css", ".x--disabled .y { color: var(--ca-text-disabled); }")).toEqual([]);
		// decorative markers are allowed explicitly
		expect(
			rules("styles/prose.css", ".prose li::marker { color: var(--ca-text-disabled); }")
		).toEqual([]);
		// de-emphasised information must use --ca-text-hint
		expect(rules("a.css", ".x { color: var(--ca-text-hint); }")).toEqual([]);
	});

	it("flags a literal --ca-brand-main in a focus rule (#24)", () => {
		expect(rules("a.css", ".a:focus-visible { outline: 2px solid var(--ca-brand-main); }")).toEqual(
			["focus-ring"]
		);
		expect(rules("a.css", ".a:focus-visible { outline: 2px solid var(--ca-focus-ring); }")).toEqual(
			[]
		);
		expect(rules("a.css", ".a:hover { border-color: var(--ca-brand-main); }")).toEqual([]);
	});
});

// #1229 (AC10): one focus system. Every component rule that draws its own focus edge, and every
// `outline: none`, is debt counted per file; the ceiling in scripts/focus-ratchet.json only goes down.
describe("focus ratchet (#1229)", () => {
	it("counts focus rules that draw an edge and outline: none, not comments or other rules", () => {
		const svelte = `<style>
			/* .x:focus-visible { outline: 2px solid red; } */
			.a:focus-visible { outline: 2px solid var(--ca-focus-ring); }
			.b:focus-within { box-shadow: 0 0 0 2px var(--ca-focus-ring); }
			.c:focus { border-color: var(--ca-focus-ring); }
			.d:focus-visible { color: red; }
			.e { outline: none; }
			.f:hover { border-color: red; }
		</style>`;
		expect(focusDebt("components/X/X.svelte", svelte)).toEqual({ focus: 3, outlineNone: 1 });
		expect(focusDebt("components/X/x.css", ".a:focus { outline: 0; }")).toEqual({
			focus: 1,
			outlineNone: 1,
		});
	});

	it("fails above the ceiling, on a new file, and when a file drops below without lowering it", () => {
		const ceiling = { "a.svelte": { focus: 2, outlineNone: 1, why: "two-tone ring" } };
		expect(checkFocusRatchet({ "a.svelte": { focus: 2, outlineNone: 1 } }, ceiling)).toEqual([]);
		expect(checkFocusRatchet({ "a.svelte": { focus: 3, outlineNone: 1 } }, ceiling)).toEqual([
			"a.svelte: 3 focus rules drawing their own edge, ceiling 2 (one focus system, #1229)",
		]);
		expect(checkFocusRatchet({ "b.svelte": { focus: 1, outlineNone: 0 } }, ceiling)).toEqual([
			"b.svelte: 1 focus rules drawing their own edge, ceiling 0 (one focus system, #1229)",
			"a.svelte: 0 focus rules, ceiling 2: lower scripts/focus-ratchet.json (bun scripts/lint-tokens.ts --update-focus)",
			"a.svelte: 0 outline: none, ceiling 1: lower scripts/focus-ratchet.json (bun scripts/lint-tokens.ts --update-focus)",
		]);
	});

	it("a file that keeps its own focus rule must say why", () => {
		const now = { "a.svelte": { focus: 1, outlineNone: 0 } };
		const msg = "a.svelte: a file that keeps its own focus rule says why in `why` (#1464)";
		expect(checkFocusRatchet(now, { "a.svelte": { focus: 1, outlineNone: 0, why: "" } })).toEqual([
			msg,
		]);
		expect(checkFocusRatchet(now, { "a.svelte": { focus: 1, outlineNone: 0, why: "  " } })).toEqual(
			[msg]
		);
		expect(
			checkFocusRatchet(now, { "a.svelte": { focus: 1, outlineNone: 0, why: "two-tone ring" } })
		).toEqual([]);
	});

	it("the package matches its ceiling exactly", async () => {
		const { readFileSync } = await import("node:fs");
		const { join } = await import("node:path");
		const root = join(import.meta.dir, "../src/lib");
		const now: Record<string, { focus: number; outlineNone: number }> = {};
		for (const f of new Bun.Glob("**/*.{svelte,css}").scanSync(root)) {
			if (f.includes(".test.") || f === "styles/base.css") continue;
			const d = focusDebt(f, readFileSync(join(root, f), "utf8"));
			if (d.focus || d.outlineNone) now[f] = d;
		}
		const ceiling = JSON.parse(
			readFileSync(join(import.meta.dir, "../scripts/focus-ratchet.json"), "utf8")
		);
		expect(checkFocusRatchet(now, ceiling)).toEqual([]);
	});
});
