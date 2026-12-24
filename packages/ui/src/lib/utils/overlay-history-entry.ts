/** How a router adds the overlay-history bridge's entries (`bridgeOverlaysToHistory`). */
export interface OverlayHistoryAdapter {
	/** Adds one entry; `n` is how many overlay entries exist afterwards. */
	push(n: number): void | Promise<void>;
	/**
	 * True when the current entry is an overlay entry left over from before a reload, with no layer open.
	 * Optional: the bridge also marks every entry it adds (`markEntry`) and reads that mark.
	 */
	isStaleEntry?(): boolean;
}

/** Returned by `bridgeOverlaysToHistory`: call it to stop the bridge. */
export interface OverlayBridge {
	(): void;
	/** History entries the bridge holds right now (one per open history layer). */
	entries(): number;
	/**
	 * Gives the entries back in one traversal without closing any layer, and resolves when the
	 * browser is on the entry under them. A router calls it before it navigates away from a page with
	 * open layers, so the new page does not sit on top of stale overlay entries.
	 */
	unwind(): Promise<void>;
}

/*
 * The rules of the machine (`primitives/layer.ts` and `overlay-history.ts`):
 * - one entry per open modal layer with `history` on; popovers, menus and hints have none;
 * - however a layer closes (button, Escape, scrim, drag), its entry is given back: history length is unchanged;
 * - Back dismisses the topmost layer only when the bridge holds an entry for it, so a refused close can ask again;
 * - focus returns to the opener and the page to its scroll position whichever way it closed.
 */

/** What the bridge has to do to bring the history entries in line with the open layers. */
export function overlayStep(open: number, entries: number): "push" | "pop" | "idle" {
	return open > entries ? "push" : open < entries ? "pop" : "idle";
}

/** Goes to the entry `key`. `committed` rejects along with `finished` when a link or Back overtakes it: one error, not two. */
export async function traverse(key: string) {
	const { committed, finished } = window.navigation.traverseTo(key);
	committed?.catch(() => {});
	await finished;
}

/** Waits for a `popstate` that is on its way; a browser that never fires it must not stop the bridge. */
export async function atMostASecond(arrival: Promise<void>) {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const limit = new Promise<void>((resolve) => (timer = setTimeout(resolve, 1000)));
	await Promise.race([arrival, limit]);
	clearTimeout(timer);
}

interface OverlayState {
	caOverlays?: number;
}

/** Overlay entries by Navigation API key, in this tab's session storage (newest last, capped). */
const STORE = "ca-overlay-entries";
const MAX_KEYS = 50;
function storedKeys(): string[] {
	try {
		return JSON.parse(sessionStorage.getItem(STORE) ?? "[]") as string[];
	} catch {
		return []; // storage blocked or unreadable: no entry is known
	}
}

/**
 * Marks the current entry as the `n`-th overlay entry. With the Navigation API the mark is the entry's
 * key, the one thing a reload keeps: SvelteKit rewrites `history.state` on start, which also drops the
 * entry's navigation state, and empties `page.state` (#1792). Without it, `history.state`.
 */
export function markEntry(n: number): void {
	const key = window.navigation?.currentEntry?.key;
	if (!key) {
		history.replaceState({ ...history.state, caOverlays: n } satisfies OverlayState, "");
		return;
	}
	try {
		sessionStorage.setItem(STORE, JSON.stringify([...storedKeys(), key].slice(-MAX_KEYS)));
	} catch {
		// Storage full or blocked: a reload on this entry then needs one more Back, nothing else.
	}
}

/** The current entry was marked by `markEntry`, whichever router pushed it. */
export function isOverlayEntry(): boolean {
	const key = window.navigation?.currentEntry?.key;
	if (key) return storedKeys().includes(key);
	return ((history.state as OverlayState | null)?.caOverlays ?? 0) > 0;
}

/** The History API: one more entry with the current state; the bridge marks it. */
export const historyAdapter: OverlayHistoryAdapter = {
	push: () => history.pushState(history.state, ""),
};

/** On a stale overlay entry reached from `from`, whether the visitor was going forward and can still (#2863). */
export function goingForward(from: NavigationHistoryEntry | null | undefined): boolean {
	const nav = window.navigation;
	const at = nav?.currentEntry?.index ?? -1;
	const was = from?.index ?? -1;
	return was >= 0 && was < at && nav.canGoForward;
}

/** Leaves the stale entry the document loaded on; returns how many `popstate`s of its own to expect. */
export function stepOffLoaded(): 0 | 1 {
	const { navigationType, from } = window.navigation?.activation ?? {};
	if (navigationType === "traverse" && goingForward(from)) {
		history.forward(); // to another document: no `popstate` here
		return 0;
	}
	history.back();
	return 1;
}

/**
 * A stale overlay entry reached while the document lives (Back or Forward inside it, or a return from the
 * back/forward cache) is crossed the way the visitor was going. `idle`: the bridge holds no entry and no layer is open.
 */
export function watchStale(idle: () => boolean): () => void {
	const nav = window.navigation;
	if (!nav) return () => {};
	const cross = (from: NavigationHistoryEntry | null | undefined) => {
		if (!idle() || !isOverlayEntry()) return;
		if (goingForward(from)) history.forward();
		else if ((from?.index ?? -1) > (nav.currentEntry?.index ?? -1)) history.back();
	};
	const onEntry = (e: NavigationCurrentEntryChangeEvent) => {
		if (e.navigationType === "traverse") cross(e.from);
	};
	const onShow = (e: PageTransitionEvent) => {
		if (e.persisted) cross(nav.activation?.from);
	};
	nav.addEventListener("currententrychange", onEntry);
	window.addEventListener("pageshow", onShow);
	return () => {
		nav.removeEventListener("currententrychange", onEntry);
		window.removeEventListener("pageshow", onShow);
	};
}
