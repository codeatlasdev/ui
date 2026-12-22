// ─── Frustration signals: repeated clicks, refused submits, dead and disabled clicks ───────────
import { createDeadClicks } from "./struggle-dead.js";
import { createDisabledClicks, disabledUnder } from "./struggle-disabled.js";
import { defaultGate, type StruggleGate } from "./struggle-gate.js";
import { createRageClicks } from "./struggle-rage.js";

export { createSessionGate, type StruggleGate } from "./struggle-gate.js";

export type StruggleKind = "rage-click" | "invalid-submit" | "dead-click" | "disabled-click";

export interface StruggleSignal {
	kind: StruggleKind;
	/** The clicked element, or the form. */
	target: unknown;
	/** Clicks, or invalid attempts, that made the signal. */
	count: number;
	/** `at` of the last click or attempt. */
	at: number;
}

export interface StruggleOptions {
	/** `count` clicks within `windowMs` ms and `radius` px of the first, on the same target. Defaults 3, 800, 40. `false` turns it off. */
	rageClicks?: { count?: number; windowMs?: number; radius?: number } | false;
	/** Invalid submits in a row on one form. Default 2. `false` turns it off. */
	invalidSubmits?: number | false;
	/** A click on a control that nothing answers within `windowMs` ms (default 1000): no DOM change, navigation, request, layer or focus move. Off by default; `attach()` only. */
	deadClicks?: boolean | { windowMs?: number };
	/** `count` clicks on one disabled or `aria-disabled` control within `windowMs` ms (defaults 2, 3000), once per control. Off by default; `attach()` only. */
	disabledClicks?: boolean | { count?: number; windowMs?: number };
	onSignal: (signal: StruggleSignal) => void;
	/** `true` lets one signal through per browser session (`createSessionGate()`); or your own gate. Default: every signal. */
	gate?: boolean | StruggleGate;
	/** Clock for events without `at`. Default `performance.now()`. */
	now?: () => number;
}

export interface StruggleDetector {
	/** One click. `attach()` calls it for you. */
	click(e: { x: number; y: number; target: unknown; at?: number }): void;
	/** A submit the form refused (native validation or yours). `attach()` listens for the native one. */
	invalidSubmit(form: unknown): void;
	/** A submit that went through: the count for that form starts over. */
	validSubmit(form: unknown): void;
	/** Listens on `root` (default `document`) for pointers, clicks, `invalid` and `submit`. Returns the way to stop. */
	attach(root?: Document | HTMLElement): () => void;
	reset(): void;
}

export function createStruggleDetector(options: StruggleOptions): StruggleDetector {
	const rage =
		options.rageClicks === false
			? null
			: createRageClicks(options.rageClicks ?? {}, (target, count, at) =>
					fire({ kind: "rage-click", target, count, at })
				);
	const invalidMax = options.invalidSubmits === false ? 0 : (options.invalidSubmits ?? 2);
	const now = options.now ?? (() => performance.now());
	const gate = options.gate === true ? defaultGate() : options.gate || null;

	const dead = options.deadClicks
		? createDeadClicks(options.deadClicks === true ? {} : options.deadClicks, (target) =>
				fire({ kind: "dead-click", target, count: 1, at: now() })
			)
		: null;
	const off = options.disabledClicks
		? createDisabledClicks(
				options.disabledClicks === true ? {} : options.disabledClicks,
				(target, count, at) => fire({ kind: "disabled-click", target, count, at })
			)
		: null;

	const invalid = new Map<unknown, number>();

	function fire(signal: StruggleSignal) {
		if (gate && !gate.take()) return;
		options.onSignal(signal);
	}

	return {
		click({ x, y, target, at = now() }) {
			rage?.click(x, y, target, at);
		},
		invalidSubmit(form) {
			if (!invalidMax) return;
			const count = (invalid.get(form) ?? 0) + 1;
			// Another form's attempt breaks the run: "in a row".
			for (const other of invalid.keys()) if (other !== form) invalid.delete(other);
			if (count < invalidMax) return void invalid.set(form, count);
			invalid.delete(form);
			fire({ kind: "invalid-submit", target: form, count, at: now() });
		},
		validSubmit(form) {
			invalid.delete(form);
		},
		attach(root: Document | HTMLElement = document) {
			const pending = new Set<unknown>();
			const onClick = (e: Event) => {
				const m = e as MouseEvent;
				const disabled = off || dead ? disabledUnder(m) : null;
				if (disabled && off) {
					// A pointer was counted on the way down; a keyboard click has only this.
					if (m.detail === 0) off.press(disabled, m.timeStamp);
					return;
				}
				if (disabled) dead?.cancel();
				else dead?.watch(e);
				this.click({ x: m.clientX, y: m.clientY, target: m.target, at: m.timeStamp });
			};
			// A natively disabled control dispatches no click: the pointer is what tells.
			const onPointerDown = (e: Event) => {
				const p = e as PointerEvent;
				const disabled = p.button === 0 && p.isPrimary !== false ? disabledUnder(p) : null;
				if (disabled) off?.press(disabled, p.timeStamp);
			};
			// Each invalid field fires its own `invalid`; they all come in the same task, so one microtask counts the attempt once.
			const onInvalid = (e: Event) => {
				const form = (e.target as HTMLInputElement).form;
				if (!form || pending.has(form)) return;
				pending.add(form);
				queueMicrotask(() => {
					pending.delete(form);
					this.invalidSubmit(form);
				});
			};
			const onSubmit = (e: Event) => this.validSubmit(e.target);
			if (off) root.addEventListener("pointerdown", onPointerDown, true);
			root.addEventListener("click", onClick, true);
			root.addEventListener("invalid", onInvalid, true);
			root.addEventListener("submit", onSubmit, true);
			return () => {
				dead?.cancel();
				root.removeEventListener("pointerdown", onPointerDown, true);
				root.removeEventListener("click", onClick, true);
				root.removeEventListener("invalid", onInvalid, true);
				root.removeEventListener("submit", onSubmit, true);
			};
		},
		reset() {
			rage?.reset();
			invalid.clear();
			dead?.reset();
			off?.reset();
		},
	};
}
