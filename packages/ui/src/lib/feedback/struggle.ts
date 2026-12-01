// ─── Frustration signals: repeated clicks and repeated invalid submits ─────────────────────────

export type StruggleKind = "rage-click" | "invalid-submit";

export interface StruggleSignal {
	kind: StruggleKind;
	/** The clicked element, or the form. */
	target: unknown;
	/** Clicks, or invalid attempts, that made the signal. */
	count: number;
	/** `at` of the last click or attempt. */
	at: number;
}

/** Decides whether a signal may be shown. `take()` is true once per session. */
export interface StruggleGate {
	take(): boolean;
}

export interface StruggleOptions {
	/** `count` clicks within `windowMs` ms and `radius` px of the first, on the same target. Defaults 3, 800, 40. `false` turns it off. */
	rageClicks?: { count?: number; windowMs?: number; radius?: number } | false;
	/** Invalid submits in a row on one form. Default 2. `false` turns it off. */
	invalidSubmits?: number | false;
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
	/** Listens on `root` (default `document`) for clicks, `invalid` and `submit`. Returns the way to stop. */
	attach(root?: Document | HTMLElement): () => void;
	reset(): void;
}

/** One signal per browser session: the first `take()` is true, later ones false, also across detectors and page loads (sessionStorage; this gate's own memory when storage is unavailable). */
export function createSessionGate({
	key = "ca-struggle-offered",
	storage = typeof sessionStorage === "undefined" ? undefined : sessionStorage,
}: {
	key?: string;
	storage?: Pick<Storage, "getItem" | "setItem">;
} = {}): StruggleGate {
	let taken = false;
	return {
		take() {
			if (taken) return false;
			taken = true;
			try {
				if (storage?.getItem(key)) return false;
				storage?.setItem(key, "1");
			} catch {
				// Storage refused: `taken` still gates this gate.
			}
			return true;
		},
	};
}

let sessionGate: StruggleGate | undefined;
function defaultGate(): StruggleGate {
	sessionGate ??= createSessionGate();
	return sessionGate;
}

export function createStruggleDetector(options: StruggleOptions): StruggleDetector {
	const rage =
		options.rageClicks === false
			? null
			: { count: 3, windowMs: 800, radius: 40, ...options.rageClicks };
	const invalidMax = options.invalidSubmits === false ? 0 : (options.invalidSubmits ?? 2);
	const now = options.now ?? (() => performance.now());
	const gate = options.gate === true ? defaultGate() : options.gate || null;

	let clicks: { x: number; y: number; at: number }[] = [];
	let clickTarget: unknown;
	const invalid = new Map<unknown, number>();

	function fire(signal: StruggleSignal) {
		if (gate && !gate.take()) return;
		options.onSignal(signal);
	}

	function click({
		x,
		y,
		target,
		at = now(),
	}: {
		x: number;
		y: number;
		target: unknown;
		at?: number;
	}) {
		if (!rage) return;
		if (target !== clickTarget) clicks = [];
		clickTarget = target;
		clicks.push({ x, y, at });
		// Only clicks that are still inside the window and the radius of the oldest one count.
		const first = () => clicks[0];
		while (
			clicks.length &&
			(at - first().at > rage.windowMs || Math.hypot(x - first().x, y - first().y) > rage.radius)
		)
			clicks.shift();
		if (clicks.length < rage.count) return;
		const count = clicks.length;
		clicks = [];
		fire({ kind: "rage-click", target, count, at });
	}

	return {
		click,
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
				click({ x: m.clientX, y: m.clientY, target: m.target, at: m.timeStamp });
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
			root.addEventListener("click", onClick, true);
			root.addEventListener("invalid", onInvalid, true);
			root.addEventListener("submit", onSubmit, true);
			return () => {
				root.removeEventListener("click", onClick, true);
				root.removeEventListener("invalid", onInvalid, true);
				root.removeEventListener("submit", onSubmit, true);
			};
		},
		reset() {
			clicks = [];
			invalid.clear();
		},
	};
}
