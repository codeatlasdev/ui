// ─── A cue that waits for the first gesture ───────────────────────────────────
// Browsers keep an AudioContext suspended until the user has pressed, tapped or typed on the page, so a cue that
// fires from the network (a new notification) before that either stays silent or is cut off. `emitAfterGesture`
// emits on the sound bus only once a gesture has been seen; `unlockOnGesture` starts watching for one. Kept out of
// `sound-bus.ts` so a page that never needs it does not pay for it.

import { type CueName, soundBus } from "./sound-bus.js";

const EVENTS = ["pointerdown", "keydown", "touchstart"] as const;
let gestured = false;
let armed = false;

/** Starts watching for the first trusted pointer, touch or key event on the page. Idempotent; a no-op on the server. */
export function unlockOnGesture(): void {
	if (gestured || armed || typeof document === "undefined") return;
	armed = true;
	const seen = (e: Event) => {
		if (!e.isTrusted) return;
		gestured = true;
		armed = false;
		for (const type of EVENTS) document.removeEventListener(type, seen, true);
	};
	for (const type of EVENTS)
		document.addEventListener(type, seen, { capture: true, passive: true });
}

/** Whether the user has made a gesture on this page since `unlockOnGesture()` was first called. */
export const hasGesture = (): boolean => gestured;

/** Emits `cue` on the sound bus when a gesture has been seen; before that it does nothing (and arms the watcher). Returns whether it emitted. */
export function emitAfterGesture(cue: CueName): boolean {
	unlockOnGesture();
	if (!gestured) return false;
	soundBus.emit(cue);
	return true;
}
