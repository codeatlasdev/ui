/**
 * Every viewport the library checks a screen at, and which check uses which (#1692). One table: the audit CLI,
 * `compare`, the Playwright config `init` writes, `auditLayout`'s reference sizes and the release audit matrix
 * all read their set from here, and the docs that name the widths are held to it (tests/viewports-docs.test.ts).
 */
export interface Viewport {
	readonly width: number;
	readonly height: number;
}

/** The sizes, by name: a common device class at a common size, plus the short heights where a layout breaks first. */
export const VIEWPORTS = {
	"phone-360": { width: 360, height: 800 },
	"phone-360-short": { width: 360, height: 640 },
	"phone-390": { width: 390, height: 844 },
	"phone-430": { width: 430, height: 932 },
	"tablet-768": { width: 768, height: 1024 },
	"laptop-1280": { width: 1280, height: 800 },
	"laptop-1280-short": { width: 1280, height: 720 },
	"laptop-1366": { width: 1366, height: 768 },
	"desktop-1440": { width: 1440, height: 900 },
	"desktop-1920": { width: 1920, height: 1080 },
} as const satisfies Record<string, Viewport>;

export type ViewportName = keyof typeof VIEWPORTS;

/** The width WCAG 1.4.10 asks content to reflow at (320 CSS px: 1280 at 400% zoom). */
export const REFLOW_WIDTH = 320;

/**
 * What each check runs at:
 * - `audit`: `codeatlas-ui audit` / `audit_screen`, after the reflow pass at {@link REFLOW_WIDTH}: the
 *   library's breakpoints (600, 900, 1200) seen from a small and a common phone, a tablet and a laptop, and a wide
 *   desktop, where a page with too little on it shows its hole (#2239).
 * - `compare`: `codeatlas-ui compare`, one phone and one laptop: the two layouts a reference differs in most.
 * - `e2e`: the Playwright projects `init --with e2e` writes: phone, tablet and laptop.
 * - `composition`: `REFERENCE_VIEWPORTS` of `auditLayout({ screen })`, wide screens and the short heights.
 * - `release`: `AUDIT_MATRIX` of the release audit, wide desktops for dead area and phones for clipping.
 */
export const VIEWPORT_SETS = {
	audit: ["phone-360", "phone-390", "tablet-768", "laptop-1280", "desktop-1920"],
	compare: ["phone-390", "laptop-1280"],
	e2e: ["phone-390", "tablet-768", "laptop-1280"],
	composition: [
		"desktop-1920",
		"desktop-1440",
		"laptop-1366",
		"laptop-1280-short",
		"phone-430",
		"phone-390",
		"phone-360-short",
	],
	release: ["desktop-1440", "desktop-1920", "phone-390", "phone-360"],
} as const satisfies Record<string, readonly ViewportName[]>;

/** The widths of a set, in its order. */
export const widthsOf = (set: keyof typeof VIEWPORT_SETS): number[] =>
	VIEWPORT_SETS[set].map((name) => VIEWPORTS[name].width);

/**
 * The viewports a screen is checked at (#1347): desktop and phone, with the short heights (768, 720, 640)
 * where a composition breaks first. The `composition` set of `./viewports.ts`.
 */
export const REFERENCE_VIEWPORTS: readonly Viewport[] = VIEWPORT_SETS.composition.map(
	(name) => VIEWPORTS[name]
);
