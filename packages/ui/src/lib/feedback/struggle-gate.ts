// ─── One signal per browser session ────────────────────────────────────────────

/** Decides whether a signal may be shown. `take()` is true once per session. */
export interface StruggleGate {
	take(): boolean;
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
export function defaultGate(): StruggleGate {
	sessionGate ??= createSessionGate();
	return sessionGate;
}
