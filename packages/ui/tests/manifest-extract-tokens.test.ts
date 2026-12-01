import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { extractSurfaces, extractTokens } from "../scripts/manifest/tokens.ts";

// #1537: a rule that comes before a comment, after a leading comment, inside an @layer, was lost: the
// pattern for "comments before a rule" could stretch from the first `/*` to a LATER `*/` and swallow
// every rule in between.

const names = (css: string) => {
	const out = new Map<string, unknown>();
	extractTokens(css, "x.css", out as never);
	return [...out.keys()];
};

describe("extractTokens keeps every rule around comments (#1537)", () => {
	it("a rule before a comment survives a leading comment and a layer statement", () => {
		const css = `/* head */
@layer a, b;
@layer a {
  .q { --ca-first: 1; }
  /* between */
  .r { --ca-second: 2; }
}`;
		expect(names(css)).toEqual(["--ca-first", "--ca-second"]);
	});

	it("a comment with braces, before a rule or inside a body, is not a rule", () => {
		const css = `/* sets (\`f({ a })\`) */
@layer a {
  /* x { y } */
  .q { --ca-first: 1; /* z { w } */ }
  /* between */
  .r { --ca-second: 2; }
}`;
		expect(names(css)).toEqual(["--ca-first", "--ca-second"]);
	});

	it("a section comment still names the group and a prose comment still describes the token", () => {
		const out = new Map<string, { group?: string; description?: string }>();
		extractTokens(
			`@layer a {
  .q {
    /* ── Spacing ── */
    /* The gap. */
    --ca-gap: 4px;
  }
  /* later */
  .r { --ca-other: 1; }
}`,
			"x.css",
			out as never
		);
		expect(out.get("--ca-gap")).toMatchObject({ group: "Spacing", description: "The gap." });
		expect(out.has("--ca-other")).toBe(true);
	});

	it("a sheet shaped like static.css keeps its shared tokens where they naturally sit: first in the layer", () => {
		const css = `/* Opt-in sheet.
 * Tokens: --ca-mk-max (content width), --ca-mk-gap (grid gap), --ca-mk-video-ratio (set by \`videoFacade({ ratio })\`). */

@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :where(.ca-mk-hero, .ca-mk-cards, .ca-sform) {
    --ca-mk-max: 72rem;
    --ca-mk-gap: var(--ca-space-6);
    font-family: var(--ca-font-sans);
  }
  :where(.ca-mk-cards) { display: grid; }

  /* ── hero ───────── */
  .ca-mk-hero { --ca-mk-hero-min-h: 28rem; }
  .ca-mk-video { --ca-mk-video-ratio: 16 / 9; }
}`;
		expect(names(css)).toEqual([
			"--ca-mk-max",
			"--ca-mk-gap",
			"--ca-mk-hero-min-h",
			"--ca-mk-video-ratio",
		]);
	});

	const sheet = join(import.meta.dir, "../src/lib/styles/static.css");
	it.skipIf(!existsSync(sheet))(
		"styles/static.css declares --ca-mk-max and --ca-mk-gap in the manifest",
		() => {
			const found = names(readFileSync(sheet, "utf8"));
			expect(found).toContain("--ca-mk-max");
			expect(found).toContain("--ca-mk-gap");
		}
	);
});

describe("extractSurfaces keeps the comment above its own block (#1537)", () => {
	it("a block takes the nearest comment above it, not one stretched from further up", () => {
		const css = `/* head */
@layer a {
  /* ── Solid — opaque ── */
  html[data-style="solid"] { --ca-blur-glass: none; }
  /* ── Frost — light blur ── */
  html[data-style="frost"] { --ca-blur-glass: 4px; }
}`;
		const by = Object.fromEntries(extractSurfaces(css).map((s) => [s.id, s.description]));
		expect(by).toEqual({ solid: "Solid — opaque", frost: "Frost — light blur" });
	});
});
