import { isTypingTarget } from "../primitives/typing.js";
import { attachable } from "./attachable.js";

export interface ScannerInputOptions {
	/** Called once per scan with the characters typed before the terminator. */
	onScan: (code: string) => void;
	/** Keys that end a scan. Default `["Enter", "Tab"]`. The terminator of a scan is swallowed (no submit, no focus move). */
	terminators?: string[];
	/** Longest pause in ms between two keys of a scan. A reader types a character every 5-30 ms, a person every 100+. Default 50. */
	maxGap?: number;
	/** Shortest code that counts. Default 3. */
	minLength?: number;
}

/**
 * Barcode readers in keyboard-wedge mode type the code like a keyboard and finish with Enter or Tab.
 * This tells a scan from typing by speed: a code is the characters that came less than `maxGap` ms
 * apart, ended by a terminator, at least `minLength` long. Slow typing, a held key and shortcuts never
 * count, and nothing is read while a text field has focus (the scan lands in the field, as it should).
 * The element only scopes the lifetime: keys are read on the document.
 * @example `<div {@attach scannerInput({ onScan: (code) => lookup(code) })}>…</div>`
 */
export const scannerInput = /* @__PURE__ */ attachable<HTMLElement, ScannerInputOptions>(
	(_node, param) => {
		let opts = param;
		let buffer = "";
		let last = Number.NEGATIVE_INFINITY;

		function onKey(e: KeyboardEvent) {
			if (e.isComposing || isTypingTarget(e.target)) {
				buffer = "";
				return;
			}
			const at = performance.now();
			const fast = at - last <= (opts.maxGap ?? 50);
			last = at;
			if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) {
				buffer = "";
				return;
			}
			if ((opts.terminators ?? ["Enter", "Tab"]).includes(e.key)) {
				const code = fast ? buffer : "";
				buffer = "";
				if (code.length >= (opts.minLength ?? 3)) {
					e.preventDefault();
					opts.onScan(code);
				}
			} else if (e.key.length === 1) {
				buffer = (fast ? buffer : "") + e.key;
			} else if (!["Shift", "CapsLock", "AltGraph", "Dead"].includes(e.key)) {
				// Any other key is not part of a code (Shift is: a reader sends it for capitals).
				buffer = "";
			}
		}

		document.addEventListener("keydown", onKey, true);
		return {
			update(next) {
				opts = next;
			},
			destroy() {
				document.removeEventListener("keydown", onKey, true);
			},
		};
	}
);
