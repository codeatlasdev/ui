// ─── Color scheme store (Svelte 5 runes) ─────────────────────────────────────
// Persists to localStorage. Applies .dark class + data-preset + data-style to <html>.
// Storage keys and validation must stay in sync with theme-script.ts.

import type { ThemeRuntime } from "../integrations/head/theme-script.js";
import { type ColorScheme, SCHEMES, STYLES, type SurfaceStyle } from "../theme/define.js";
import { writeThemeColor } from "../theme/page-theme-color.js";
import type { PresetId } from "../tokens/presets.js";
import { scheduleChromeSync, startChromeSync } from "./chrome-sync.js";
import { clientCommand, command } from "./command.js";
import { setRuntimeTokens } from "./runtime-tokens.js";
import { themeDefaults } from "./theme-defaults.js";
import { readStorage, writeStorage } from "./theme-storage.js";

export type { ColorScheme, SurfaceStyle };

const hasDOM = typeof document !== "undefined";

const runtime = (): ThemeRuntime | undefined => (hasDOM ? window.__caTheme : undefined);

function resolveScheme(pref: ColorScheme): "light" | "dark" {
	if (pref !== "system") return pref;
	if (!hasDOM) return themeDefaults().scheme === "light" ? "light" : "dark";
	return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyToDOM(resolved: "light" | "dark", preset: PresetId, style: SurfaceStyle): void {
	if (!hasDOM) return;
	const html = document.documentElement;
	html.classList.toggle("dark", resolved === "dark");
	html.setAttribute("data-preset", preset);
	html.setAttribute("data-style", style);
	writeThemeColor(runtime()?.colors[preset]?.[resolved === "dark" ? 1 : 0], resolved === "dark");
	// Refine from what is actually painted at the top edge (no-op until init()).
	scheduleChromeSync();
}

const attr = (name: string, fallback: string) =>
	(hasDOM && document.documentElement.getAttribute(name)) || fallback;

// ── Svelte 5 reactive store ───────────────────────────────────────────────────
function createColorSchemeStore() {
	// Server: the theme the app registered (`setThemeDefaults`). Client: `<html>` and storage.
	const fallback = themeDefaults();
	const known = runtime()?.known ?? fallback.known;
	let preference = $state<ColorScheme>(
		readStorage("ca-scheme", SCHEMES, attr("data-ca-scheme", fallback.scheme) as ColorScheme)
	);
	let preset = $state<PresetId>(
		readStorage("ca-preset", known, attr("data-preset", fallback.preset))
	);
	let style = $state<SurfaceStyle>(
		readStorage("ca-style", STYLES, attr("data-ca-style", fallback.style) as SurfaceStyle)
	);

	// Bumped whenever the OS scheme may have changed so `resolved` re-reads matchMedia.
	let systemTick = $state(0);
	const resolved = $derived.by(() => {
		void systemTick;
		return resolveScheme(preference);
	});

	function setPreference(pref: ColorScheme) {
		preference = pref;
		systemTick++;
		writeStorage("ca-scheme", pref);
		applyToDOM(resolveScheme(pref), preset, style);
	}

	function setPreset(p: PresetId) {
		preset = p;
		writeStorage("ca-preset", p);
		applyToDOM(resolved, p, style);
	}

	function setStyle(s: SurfaceStyle) {
		style = s;
		writeStorage("ca-style", s);
		applyToDOM(resolved, preset, s);
	}

	let teardown: (() => void) | undefined;

	/** Call in root +layout.svelte. Re-applies state to <html>; listeners attach once. Returns cleanup. */
	function init(): () => void {
		if (!hasDOM) return () => {};
		applyToDOM(resolved, preset, style);
		if (teardown) return teardown;
		document.documentElement.setAttribute("data-ca-live", "");
		const mq = window.matchMedia("(prefers-color-scheme: dark)");
		const onChange = () => {
			systemTick++;
			if (preference === "system") applyToDOM(resolveScheme("system"), preset, style);
		};
		mq.addEventListener("change", onChange);
		const stopChrome = startChromeSync();
		teardown = () => {
			mq.removeEventListener("change", onChange);
			stopChrome();
			document.documentElement.removeAttribute("data-ca-live");
			teardown = undefined;
		};
		return teardown;
	}

	return {
		get preference() {
			return preference;
		},
		get resolved() {
			return resolved;
		},
		get preset() {
			return preset;
		},
		get style() {
			return style;
		},
		get isDark() {
			return resolved === "dark";
		},
		/** Every valid preset id for this app (built-ins + brand presets). */
		get presets() {
			return known;
		},
		setPreference: clientCommand(setPreference),
		toggle: clientCommand(() => setPreference(resolved === "dark" ? "light" : "dark")),
		setPreset: clientCommand(setPreset),
		setStyle: clientCommand(setStyle),
		setTokens: command(setRuntimeTokens),
		init: command(init),
	};
}

/** Theme store: `preference` (light/dark/system), `resolved`, `preset`, `style`, `isDark`, with `setPreference`, `toggle`, `setPreset`, `setStyle`, `setTokens`. Persisted in localStorage and mirrored to `<html>`; call `colorScheme.init()` once in the root layout. */
export const colorScheme = createColorSchemeStore();
