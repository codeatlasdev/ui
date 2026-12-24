// ─── "Apply to site": a theme worn by this browser only ──────────────────────────────────────────
// Two pages write it: a design style's page (`/styles/<id>/`) and the Theme Studio. Either compiles its theme to
// CSS once and stores it under the visitor-only key; the head boot script (`scripts/theme-boot.ts`) replays it
// before the first paint. Nothing here touches the published theme, the build output or the package defaults:
// remove the key and the site is exactly what ships. The visitor's own scheme and preset are never changed
// beyond what the theme itself names (`preset`, `style`), and `resetSite` restores them from `prev`.

import {
	colorScheme,
	DESIGN_STYLES,
	type DesignStyleId,
	defineTheme,
	designDefaults,
	designStyle,
	type SurfaceStyle,
	themeCSS,
} from "@codeatlasdev/ui";
import { SITE_KEY } from "./theme-keys";

/** What is persisted. `css` is the compiled theme, so the boot script needs no library code. */
export interface SiteTheme {
	v: 1;
	css: string;
	/** `data-preset` to show: a built-in id, or the site's own default preset id for a custom brand. */
	preset: string;
	/** `data-style` (surface material). */
	style: SurfaceStyle;
	/** The theme's `look`. Absent: the page turns off the one this site has. */
	look?: "soft";
	/** Set by the Theme Studio: its state as a share code, so the editor reopens on exactly what is applied. */
	share?: string;
	/** Set by a style page: the design style it applied. */
	recipe?: DesignStyleId;
	/** What the visitor had before applying, restored by `resetSite`. */
	prev: { preset: string; style: string };
}

/** What a writer hands over: everything but the bookkeeping (`v`, `prev`). */
export type SiteThemeInput = Omit<SiteTheme, "v" | "prev">;

/**
 * The stored record. Records written before `share` and `recipe` existed kept both in one `code` string
 * (`style:<id>` from a style page, a share code from the Studio): they are split here, so no caller sees `code`.
 */
export function readApplied(): SiteTheme | null {
	try {
		const raw = JSON.parse(localStorage.getItem(SITE_KEY) ?? "null") as
			| (Omit<SiteTheme, "prev"> & { prev?: SiteTheme["prev"]; code?: string })
			| null;
		if (!raw || raw.v !== 1 || typeof raw.css !== "string") return null;
		const { code, ...rest } = raw;
		const prev = rest.prev ?? { preset: colorScheme.preset, style: colorScheme.style };
		if (rest.share === undefined && rest.recipe === undefined && typeof code === "string") {
			const id = code.startsWith("style:") ? code.slice(6) : "";
			if (id in DESIGN_STYLES) return { ...rest, prev, recipe: id as DesignStyleId };
			return { ...rest, prev, share: code };
		}
		return { ...rest, prev };
	} catch {
		return null;
	}
}

/** The design style a style page applied, when the stored record came from one. */
export function appliedStyle(): DesignStyleId | null {
	return readApplied()?.recipe ?? null;
}

function writeStyle(css: string) {
	let el = document.getElementById(SITE_KEY);
	if (!css) return el?.remove();
	if (!el) {
		el = document.createElement("style");
		el.id = SITE_KEY;
	}
	el.textContent = css;
	// Last in the head: the site's own theme and component styles share these selectors.
	document.head.appendChild(el);
}

/** The package's own knobs, over the ones this site sets: a theme says nothing about a value it leaves at its default. */
const DEFAULTS = `:root{${Object.entries(designDefaults())
	.map(([name, value]) => `${name}:${value};`)
	.join("")}}\n`;

/** Make the whole site wear `theme`, for this browser only. Returns the stored record. */
export function applyToSite(theme: SiteThemeInput): SiteTheme {
	const applied: SiteTheme = {
		v: 1,
		...theme,
		css: DEFAULTS + theme.css,
		prev: readApplied()?.prev ?? { preset: colorScheme.preset, style: colorScheme.style },
	};
	try {
		localStorage.setItem(SITE_KEY, JSON.stringify(applied));
	} catch {
		/* private mode / quota: the theme still shows for this page */
	}
	writeStyle(applied.css);
	if (theme.look) delete document.documentElement.dataset.caLook;
	else document.documentElement.dataset.caLook = "off";
	colorScheme.setStyle(theme.style);
	// A preset the page's init script does not know (a custom brand) rides on the site's own preset id instead.
	if (colorScheme.presets.includes(theme.preset)) colorScheme.setPreset(theme.preset);
	return applied;
}

/** Compile a design style to the CSS the whole page wears: what an app that uses `designStyle(id)` ships. */
export function recipeCSS(id: DesignStyleId): string {
	return themeCSS(defineTheme(designStyle(id)));
}

/** Make the whole site wear the design style `id`. */
export function applyStyleToSite(id: DesignStyleId): SiteTheme {
	return applyToSite({
		css: recipeCSS(id),
		preset: colorScheme.preset,
		style: (DESIGN_STYLES[id].theme.defaultStyle ?? "solid") as SurfaceStyle,
		recipe: id,
	});
}

/** Back to what the site ships: drops the stored theme and restores the visitor's own choices. */
export function resetSite(): void {
	const applied = readApplied();
	try {
		localStorage.removeItem(SITE_KEY);
	} catch {
		/* nothing stored */
	}
	writeStyle("");
	delete document.documentElement.dataset.caLook;
	if (applied) {
		colorScheme.setStyle(applied.prev.style as SurfaceStyle);
		if (colorScheme.presets.includes(applied.prev.preset))
			colorScheme.setPreset(applied.prev.preset);
	}
}
