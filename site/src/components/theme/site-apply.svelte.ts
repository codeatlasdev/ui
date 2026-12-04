// "Apply to the whole site", owned by the always-mounted Theme Studio: in the Code panel, which a phone mounts only
// while its sheet is open, Surprise me and every edit changed the preview and never the site (#1783).
// On by default; opening the studio changes nothing, the first edit does. Turning it off is remembered.
import { announce } from "@codeatlasdev/ui";
import { onMount } from "svelte";
import { applyToSite, readApplied, resetSite } from "~/lib/apply-site";
import { SITE_OFF_KEY } from "~/lib/theme-keys";
import { siteTheme } from "./studio-output";
import { encodeState, type StudioState } from "./studio-state";

export interface SiteApply {
	readonly on: boolean;
	/** The applied theme is not the editor's (a style page applied another, or the studio reopened). */
	readonly differs: boolean;
	toggle(on: boolean): void;
}

const store = (off: boolean) => {
	try {
		if (off) localStorage.setItem(SITE_OFF_KEY, "1");
		else localStorage.removeItem(SITE_OFF_KEY);
	} catch {}
};
const storedOff = () => {
	try {
		return localStorage.getItem(SITE_OFF_KEY) === "1";
	} catch {
		return false;
	}
};

/** Call once, at the studio's init. */
export function createSiteApply(theme: () => StudioState, sitePreset: () => string): SiteApply {
	let on = $state(true);
	let applied = $state<string | null>(null);
	let start = "";
	let frame = 0;
	const code = $derived(encodeState(theme()));
	const apply = () => (applied = applyToSite(siteTheme(theme(), sitePreset())).share ?? "");

	onMount(() => {
		const stored = readApplied();
		on = stored !== null || !storedOff();
		applied = stored ? (stored.share ?? "") : null;
		start = code;
		return () => cancelAnimationFrame(frame);
	});

	// While on, every change re-applies, at most once per frame. The theme the studio opened with is not an edit.
	$effect(() => {
		if (!on || !start || frame || (code === start && applied === null)) return;
		frame = requestAnimationFrame(() => {
			frame = 0;
			apply();
		});
	});

	return {
		get on() {
			return on;
		},
		get differs() {
			return applied !== null && applied !== code;
		},
		toggle(next) {
			cancelAnimationFrame(frame);
			frame = 0;
			on = next;
			store(!next);
			if (next) apply();
			else {
				resetSite();
				applied = null;
			}
			announce(next ? "Theme applied to the site" : "Site theme reset to sketchbook", "polite");
		},
	};
}
