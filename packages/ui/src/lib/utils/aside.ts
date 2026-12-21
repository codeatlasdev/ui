import type { Snippet } from "svelte";

/** What a page's companion column holds, which sets its width (#1055). */
export type AsideKind = "preview" | "properties" | "help";

/** The companion column of PageShell, AppForm and AppSettings: one set of props, one behaviour. */
export interface PageAsideProps {
	/**
	 * Companion column (preview, help, status, in-page index). Beside the content (sticky) once the
	 * page body is wide enough, after the content below that. Rendered as `<aside>`.
	 */
	aside?: Snippet;
	/** Accessible name of the `<aside>` landmark. Default: "Page sidebar" (localized). */
	asideLabel?: string;
	/** Width of the aside column (any CSS length). Default `17rem` in PageShell, `20rem` in AppForm and AppSettings. */
	asideWidth?: string;
	/**
	 * What the aside holds, which sets its width (#1055): `preview` (a live preview: 2/5 of the split,
	 * 26-44rem), `properties` (20rem), `help` (18rem). `asideWidth` wins.
	 */
	asideKind?: AsideKind;
	/**
	 * Sticks the aside this far from the top (any CSS length; `0` inside the page's own scroller) and
	 * bounds it to the screen: an aside taller than that scrolls inside.
	 */
	stickyOffset?: string;
	/**
	 * Whether the main column's data has arrived. While `false` and the aside is stacked under the
	 * content (a narrow page), the aside stays hidden, so it never shows first and is then pushed down
	 * when the content lands (#1831). Side by side it shows at once. @default true
	 */
	contentReady?: boolean;
}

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

/**
 * `--ca-aside-top` from `stickyOffset`. The screen bound subtracts it inside `calc()`, where a unitless
 * `0` (the documented value inside the page's own scroller) is invalid and would drop the bound.
 */
export function asideTop(offset: string | undefined): string | undefined {
	return offset !== undefined && Number(offset) === 0 && offset.trim() !== "" ? "0px" : offset;
}
