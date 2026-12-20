import { describe, expect, it } from "bun:test";
import {
	BREAKPOINT_WIDTHS,
	checkFocusRatchet,
	focusDebt,
	lintSource,
} from "../../scripts/lint-tokens.ts";
import { BREAKPOINTS } from "../../src/lib/components/Layout/breakpoints.ts";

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
		const input = "input { font-size: 12px; }";
		expect(rules("A.svelte", `<script>const css = "${input}";</script><div></div>`)).toEqual([]);
		expect(rules("A.svelte", `<style>${input}</style>`)).toEqual(["input-font-size"]);
	});

	it("flags input font-size under 16px unless guarded by max()", () => {
		expect(rules("a.css", "input.x { font-size: 14px; }")).toEqual(["input-font-size"]);
		expect(rules("a.css", ".ca-field textarea { font-size: 15px; }")).toEqual(["input-font-size"]);
		expect(rules("a.css", "input { font-size: max(16px, 1em); }")).toEqual([]);
		expect(rules("a.css", "input { font-size: 16px; }")).toEqual([]);
		expect(rules("a.css", ".label { font-size: 12px; }")).toEqual([]);
	});

	// #1840: a type-scale token is under 16px with a smaller root (body2 is 12.2px at a 15px root), so a field that
	// reads one zooms iOS just like a literal. Fields read --ca-input-font-size (max(16px, body2) on touch).
	it("flags a field font-size read from a type-scale token", () => {
		expect(rules("a.css", ".ca-composer__input { font-size: var(--ca-font-size-body2); }")).toEqual(
			["input-font-size"]
		);
		expect(
			rules("a.css", "textarea { font: 400 var(--ca-font-size-caption) / 1.4 sans-serif; }")
		).toEqual(["input-font-size"]);
		expect(rules("a.css", ".ca-tf__input { font-size: var(--ca-input-font-size); }")).toEqual([]);
		const floored =
			".ca-qty__input { font-size: max(var(--ca-input-font-floor), var(--ca-font-size-body1)); }";
		expect(rules("a.css", floored)).toEqual([]);
		expect(rules("a.css", ".ca-chip__label { font-size: var(--ca-font-size-caption); }")).toEqual(
			[]
		);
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

	it("flags an off-scale width in a .astro <style> block and in a matchMedia string", () => {
		const astro = "<div/>\n<style>\n@media (max-width: 900px) { .a { gap: 0 } }\n</style>";
		expect(rules("Foo.astro", astro)).toEqual(["breakpoint"]);
		expect(rules("Foo.astro", astro.replace("900px", "899.98px"))).toEqual([]);
		const ts = 'const small = matchMedia("(max-width: 900px)").matches;';
		expect(rules("motion.ts", ts)).toEqual(["breakpoint"]);
		// on the scale: ast-grep's media-literal reads the spelling, this rule only the scale
		expect(rules("motion.ts", 'matchMedia("(max-width: 899.98px)")')).toEqual([]);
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
		const root = join(import.meta.dir, "../../src/lib");
		const now: Record<string, { focus: number; outlineNone: number }> = {};
		for (const f of new Bun.Glob("**/*.{svelte,css}").scanSync(root)) {
			if (f.includes(".test.") || f === "styles/base.css") continue;
			const d = focusDebt(f, readFileSync(join(root, f), "utf8"));
			if (d.focus || d.outlineNone) now[f] = d;
		}
		const ceiling = JSON.parse(
			readFileSync(join(import.meta.dir, "../../scripts/focus-ratchet.json"), "utf8")
		);
		expect(checkFocusRatchet(now, ceiling)).toEqual([]);
	});
});
