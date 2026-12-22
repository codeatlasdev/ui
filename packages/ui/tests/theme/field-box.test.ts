import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";

const css = (file: string) =>
	readFileSync(new URL(`../../src/lib/${file}`, import.meta.url), "utf8").replace(
		/\/\*[\s\S]*?\*\//g,
		""
	);
const materials = css("styles/materials.css");

/** The `--ca-field-*` tokens a rule of materials.css declares; the first rule holds the defaults. */
function fieldTokens(body: string): Record<string, string> {
	return Object.fromEntries(
		[...body.matchAll(/(--ca-field-[a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]])
	);
}
const root = fieldTokens(
	/\[data-style\]\s*\{([^}]*--ca-field-bg[^}]*)\}/.exec(materials)?.[1] ?? ""
);
const rule = (selector: string) =>
	fieldTokens(
		materials
			.split(`\n${selector} {`)
			.slice(1)
			.map((r) => r.slice(0, r.indexOf("}")))
			.join("\n")
	);

const STYLES = [
	"solid",
	"flat",
	"outlined",
	"tonal",
	"clay",
	"neumorphic",
	"frosted",
	"glass",
	"chrome",
];

describe("the box of a field (#2414)", () => {
	const cases = [
		...STYLES.map((s) => `[data-style="${s}"]`),
		...["outlined", "filled", "underline"].map((v) => `[data-ca-field="${v}"]`),
	];
	for (const selector of cases)
		it(`${selector}: an edge at 3:1 marks an empty field (WCAG 1.4.11)`, () => {
			const t = { ...root, ...rule(selector) };
			// The first shadow is painted on top: after the style's own, neumorphic hid the edge at 1.4:1.
			const whole = t["--ca-field-border-color"] === "var(--ca-edge-boundary)";
			const first = t["--ca-field-shadow"].trimStart();
			expect(
				whole ||
					/^(var\(--ca-field-edge\)|inset 0 calc\(-1 \* .*var\(--ca-edge-boundary\)$)/.test(first)
			).toBe(true);
			expect(root["--ca-field-edge"]).toContain("--ca-edge-boundary");
		});

	it("increased contrast draws the whole outline again", () => {
		const more = materials.split("@media (prefers-contrast: more)")[1] ?? "";
		expect(more).toMatch(/--ca-field-border-color:\s*var\(--ca-edge-boundary\)/);
	});

	it("`outlined` is the whole outline, in the theme and on one field", () => {
		expect(rule('[data-ca-field="outlined"]')["--ca-field-border-color"]).toBe(
			"var(--ca-edge-boundary)"
		);
	});
});
