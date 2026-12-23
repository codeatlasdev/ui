import type { FilterFacet } from "../../../../packages/ui/scripts/index-search";

export const FACET_TITLES: Record<FilterFacet, string> = {
	kind: "Kind",
	subtype: "Subtype",
	style: "Style",
	motion: "Motion",
	interaction: "Interaction",
	layout: "Layout",
	colorMode: "Colour mode",
	density: "Density",
	tech: "Tech",
	cost: "Cost",
	component: "Component",
};

/** A group id as a person reads it: `docs-kit` is "Docs kit". */
export function groupLabel(g: string): string {
	const w = g.replace(/-/g, " ");
	return w.charAt(0).toUpperCase() + w.slice(1);
}

/** A facet value as a person reads it: `component/input` is "Input", `js-light` is "Js light". */
export const valueLabel = (facet: FilterFacet, v: string): string =>
	groupLabel(facet === "subtype" ? (v.split("/").pop() ?? v) : v);
