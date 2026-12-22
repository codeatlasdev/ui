import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Glob } from "bun";
import { kindOf as readKind } from "../../scripts/manifest/token-kind.ts";
import { buildTokens, extractTokens } from "../../scripts/manifest/tokens.ts";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import type { TokenKind } from "../../src/cli/check/token-kinds.ts";
import { checkSource } from "../../src/cli/check/source.ts";

const tokens = buildTokens();
const kindOf = (name: string) => tokens.find((t) => t.name === name)?.kind;
const catalog = buildCatalog({
	manifest: { components: [], exports: [] },
	parts: { components: [] },
	packageExports: ["."],
	tokens: { tokens },
});
const found = (
	src: string,
	file = "a.css",
	declared: () => ReadonlySet<string> = () => new Set()
) => checkSource(file, src, catalog, { guard: false, declared }).map((f) => `${f.rule} ${f.fix}`);

describe("the kind of a token (#2230)", () => {
	it("is what its value resolves to, through the tokens it reads", () => {
		const kinds: Record<string, TokenKind | undefined> = {
			"--ca-text-secondary": "color",
			"--ca-text-caption": "font",
			"--ca-edge-separator": "color",
			"--ca-semantic-error-fg": "color",
			"--ca-text-body": "color",
			"--ca-font-sans": "font-family",
			"--ca-font-size-body2": "length",
			"--ca-radius-control": "length",
			"--ca-space-0": "length",
			"--ca-safe-bottom": "length",
			"--ca-panel-shadow": "shadow",
			"--ca-overlay-blur": "filter",
			"--ca-enter-base": "duration",
			"--ca-ease-standard": "easing",
			"--ca-font-weight-bold": "number",
			"--ca-noise-image": "image",
			"--ca-heading-case": undefined,
		};
		expect(Object.fromEntries(Object.keys(kinds).map((n) => [n, kindOf(n)]))).toEqual(kinds);
	});

	it("is one per name: no two sheets declare a token as different things", () => {
		const styles = join(import.meta.dir, "../../src/lib/styles");
		const values = new Map(tokens.map((t) => [t.name, t.value || t.dark]));
		const kinds = new Map<string, Set<string>>();
		for (const sheet of new Glob("**/*.css").scanSync(styles)) {
			const own = new Map();
			extractTokens(readFileSync(join(styles, sheet), "utf8"), sheet, own);
			for (const { name, value, dark } of own.values()) {
				const kind = readKind(value || dark, (n) => values.get(n));
				if (kind) kinds.set(name, (kinds.get(name) ?? new Set()).add(kind));
			}
		}
		expect([...kinds].filter(([, k]) => k.size > 1).map(([n, k]) => [n, ...k])).toEqual([]);
	});

	it("limits the names an unknown token is told to be", () => {
		const [hit, ...rest] = found(".x { color: var(--ca-text-tertiary); }");
		expect(rest).toEqual([]);
		expect(hit).toContain("`--ca-text-secondary`");
		expect(hit).not.toContain("--ca-text-caption");
		// The same guess in a property that takes a font shorthand is told the font.
		expect(found(".x { font: var(--ca-text-captoin); }")[0]).toContain("`--ca-text-caption`");
	});
});

describe("token-kind: a token in a property of another kind (#2230)", () => {
	it("names the declaration that does take it, or the token of the right kind", () => {
		expect(found(".x { color: var(--ca-text-caption); }")).toEqual([
			expect.stringMatching(/^token-kind .*`font: var\(--ca-text-caption\)`/),
		]);
		expect(found(".x { font-size: var(--ca-text-caption); }")[0]).toContain(
			"`--ca-font-size-caption`"
		);
		expect(found(".x { padding: 0 var(--ca-text-secondary); }")).toHaveLength(1);
		expect(found('<p style="color: var(--ca-space-4)">x</p>', "a.svelte")).toHaveLength(1);
		expect(found('<p style:color="var(--ca-space-4)">x</p>', "a.svelte")).toHaveLength(1);
	});

	it.each([
		".x { border: var(--ca-border-width) solid var(--ca-outline-subtle); }",
		".x { background: var(--ca-surface-base) var(--ca-noise-image); }",
		".x { font: var(--ca-font-weight-bold) var(--ca-font-size-body1) / var(--ca-line-height-body) var(--ca-font-sans); }",
		".x { padding: calc(var(--ca-space-4) * var(--ca-density)); }",
		".x { background-color: color-mix(in oklab, var(--ca-brand-main) 8%, transparent); }",
		".x { transition: opacity var(--ca-duration-fast) var(--ca-ease-standard); }",
		".x { box-shadow: var(--ca-panel-shadow), 0 0 0 var(--ca-border-width) var(--ca-edge-focus); }",
		".x { line-height: var(--ca-line-height-snug); margin: 0 auto var(--ca-space-0); }",
		".x:hover { background-image: linear-gradient(var(--ca-brand-main), var(--ca-brand-dark)); }",
		".x { --ca-focus-ring: var(--ca-text-caption); }",
	])("passes %s", (css) => {
		expect(found(css)).toEqual([]);
	});

	it("leaves a token the app redefines alone: its kind is the app's", () => {
		const css = ".x { color: var(--ca-text-caption); }";
		expect(found(css, "a.css", () => new Set(["--ca-text-caption"]))).toEqual([]);
	});
});
