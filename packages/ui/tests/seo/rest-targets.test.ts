import { describe, expect, it } from "bun:test";
import { describedBy, uncoveredRest } from "../../../../site/src/lib/rest-targets.ts";
import { componentRestTargets, restLine } from "../../scripts/manifest/rest.ts";

// #1066: the manifest records where each component sends the attributes it does not own, and the docs print it.
const targets = componentRestTargets();

describe("rest targets (#1066)", () => {
	it("follows the spread to the element, through wrappers", () => {
		expect(targets.get("Badge")).toEqual(["span"]);
		expect(targets.get("Kbd")).toEqual(["kbd"]);
		expect(targets.get("Switch")).toEqual(["input"]);
		expect(targets.get("Dialog")).toEqual(["dialog"]);
		// Callout spreads on Alert, which spreads on its `<div>`.
		expect(targets.get("Callout")).toEqual(["div"]);
		expect(targets.get("ChartCard")).toEqual(["svelte:element"]);
	});

	it("a component with no element of its own has no target", () => {
		for (const name of ["Tooltip", "Popover", "DropdownMenu", "Seo", "I18nProvider"])
			expect(targets.has(name)).toBe(false);
	});

	it("words the target", () => {
		expect(restLine(["span"])).toBe("Forwards other attributes to `<span>`.");
		expect(restLine(["main", "div"])).toBe("Forwards other attributes to `<main>` or `<div>`.");
		expect(restLine(["svelte:element"])).toBe("Forwards other attributes to its root element.");
	});

	it("a page names the components its Props tables do not describe", () => {
		const body = [
			'<Props for="TrendBadge" title="TrendBadge props" rows={[]} />',
			"<Row><Callout>x</Callout><TrendBadge /><Tooltip /></Row>",
		].join("\n");
		expect(describedBy('for="A, B"', "/docs/x/", targets)).toEqual(["A", "B"]);
		expect(describedBy('title="Badge props"', "/docs/display/badge/", targets)).toEqual(["Badge"]);
		expect(uncoveredRest(body, "/docs/x/y/", targets)).toEqual(["Callout", "Row"]);
	});
});
