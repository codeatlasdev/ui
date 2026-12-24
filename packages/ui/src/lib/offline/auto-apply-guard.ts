// What holds an automatic reload back (see `auto-apply.svelte.ts`).
import { isFormDirty } from "./form-dirty.js";

/** One automatic reload per version: held until a check finds the running build current, so a reload cannot loop. */
export const CLAIM = "ca-release-auto";
const DIALOG = 'dialog[open], [aria-modal="true"], [role$="dialog"][data-state="open"]';

const playing = () =>
	[...document.querySelectorAll<HTMLMediaElement>("video, audio")].some((m) => !m.paused);

export function claim(): boolean {
	try {
		if (sessionStorage.getItem(CLAIM)) return false;
		sessionStorage.setItem(CLAIM, "1");
		return true;
	} catch {
		// Nowhere to remember it: never risk a loop.
		return false;
	}
}

/** Typed input, `data-ca-dirty`, an open dialog or playing media: a reload now would take something away. */
export const held = () => isFormDirty() || !!document.querySelector(DIALOG) || playing();
