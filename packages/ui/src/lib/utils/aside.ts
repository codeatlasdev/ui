/** What a page's companion column holds, which sets its width (#1055). */
export type AsideKind = "preview" | "properties" | "help";

const WIDTH: Record<AsideKind, string> = {
	// 2/5 of the split (the main column keeps 3/5), never under 26rem or over 44rem.
	preview: "clamp(26rem, 40%, 44rem)",
	properties: "20rem",
	help: "18rem",
};

/** The aside column width: an explicit `asideWidth` wins, then the kind's; undefined keeps the layout's default. */
export function asideColumn(
	kind: AsideKind | undefined,
	width: string | undefined
): string | undefined {
	return width ?? (kind ? WIDTH[kind] : undefined);
}
