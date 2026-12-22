/** Tokens no stylesheet divider names (the generated preset sheets, `defineTheme` roles, springs): their family. */
export const FAMILY_GROUPS: readonly [RegExp, string][] = [
	[/^--ca-text-(?:title|heading|body|label|caption|num)-/, "Typography"],
	[/^--ca-semantic-/, "Semantic colours"],
	[/^--ca-spring-/, "Springs"],
	[/^--ca-(?:glass|glow|vibrancy|mat)-|^--ca-page-mesh$/, "Glass and surfaces"],
	[/^--ca-(?:brand|surface|text|outline|focus|scrim|tooltip)-/, "Colour roles"],
];
