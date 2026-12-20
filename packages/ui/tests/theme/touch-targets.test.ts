import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";

/**
 * #417: the coarse-pointer hit-area lists in base.css are edited by many PRs. A merge once dropped a
 * comma, fusing `.glass-btn-clear .ca-tf__reveal` into a descendant selector, so the password
 * reveal button lost its 44px target. Each list must be plain class selectors, unique, and the
 * `position: relative` list must equal the `::after` overlay list.
 */
const css = readFileSync(new URL("../../src/lib/styles/base.css", import.meta.url), "utf8");
const block = css.slice(css.indexOf("@media (pointer: coarse)"));
const lists = [...block.matchAll(/:where\(([^)]*)\)\s*(::after)?\s*\{/g)].slice(0, 2).map((m) =>
	m[1]
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean)
);

describe("touch hit-area lists (#417)", () => {
	it("has the position list and the ::after overlay list", () => {
		expect(lists).toHaveLength(2);
	});

	it("every entry is a single class selector, listed once", () => {
		for (const list of lists) {
			expect(list.filter((s) => !/^\.[a-z][\w-]*$/.test(s))).toEqual([]);
			expect(list.filter((s, i) => list.indexOf(s) !== i)).toEqual([]);
		}
	});

	it("both lists hold the same controls", () => {
		expect([...lists[0]].sort()).toEqual([...lists[1]].sort());
	});

	it("covers the password reveal button", () => {
		expect(lists[0]).toContain(".ca-tf__reveal");
	});
});

/**
 * #1817: `.ca-hit` gives an app's own small link or button the library's hit area. The floors are what the
 * `target-size` detector measures: 24 px on a fine pointer whatever the density (a `--ca-space-*` step is 18 px
 * in `compact`), the touch target under a coarse one.
 */
describe("ca-hit utility (#1817)", () => {
	const read = (f: string) =>
		readFileSync(new URL(`../../src/lib/styles/${f}`, import.meta.url), "utf8");
	const tokens = new Map(
		[...read("tokens.css").matchAll(/(--ca-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])
	);
	const utilities = read("utilities.css");
	const coarseAt = utilities.indexOf("@media (pointer: coarse)");
	/** The `max(100%, <floor>)` of `.ca-hit::after`'s `prop` inside (`coarse`) or outside the media query, resolved. */
	const floor = (prop: "width" | "height", coarse: boolean) => {
		const rules = [...utilities.matchAll(/\.ca-hit::after\s*\{([^}]*)\}/g)].filter(
			(m) => coarseAt >= 0 && m.index > coarseAt === coarse
		);
		const value = rules
			.map((m) => m[1].match(new RegExp(`(?:^|[\\s;])${prop}:\\s*max\\(100%,\\s*([^;]+)\\);`))?.[1])
			.find(Boolean);
		let v = value;
		for (let i = 0; v?.startsWith("var(") && i < 5; i++) {
			const [, name, fallback] = v.match(/^var\((--[\w-]+)(?:,\s*(.+))?\)$/) ?? [];
			v = tokens.get(name) ?? fallback;
		}
		return v;
	};

	it("floors the hit area at 24px on a fine pointer, independent of density", () => {
		expect([floor("width", false), floor("height", false)]).toEqual(["24px", "24px"]);
	});

	it("floors it at the touch target under a coarse pointer", () => {
		expect([floor("width", true), floor("height", true)]).toEqual(["44px", "44px"]);
	});
});
