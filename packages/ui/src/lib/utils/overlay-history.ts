import { dismissTopLayer, onLayerChange, withPageInPlace } from "../primitives/index.js";
import {
	atMostASecond,
	historyAdapter,
	isOverlayEntry,
	markEntry,
	type OverlayBridge,
	type OverlayHistoryAdapter,
	overlayStep,
	stepOffLoaded,
	traverse,
} from "./overlay-history-entry.js";
import { watchLeaving } from "./overlay-history-leaving.js";

/** The bridge's parameter and return types, part of its public API. */
export type { OverlayBridge, OverlayHistoryAdapter };

/**
 * Keeps one history entry per open modal layer, so the browser's Back (Android hardware Back, the iOS edge swipe, an
 * installed PWA's Back) closes the topmost one instead of leaving the page. Returns the function that stops it.
 * Pass an `adapter` to push through a router (SvelteKit's shallow routing) instead of `pushState`.
 *
 * Modal layers are Dialog, AlertDialog, Sheet, Drawer, MobilePane, CommandPalette and Lightbox; one opts out with
 * `history={false}`. Popovers, menus and hints never enter history. Closing a layer by button, Escape or scrim consumes
 * its entry, so the history length is the same after open + close as before.
 *
 * Opt-in at app level: SvelteKit mounts `<OverlayHistory />` from `@codeatlasdev/ui/kit`; Astro and plain Vite call it once.
 */
export function bridgeOverlaysToHistory(
	adapter: OverlayHistoryAdapter = historyAdapter
): OverlayBridge {
	if (typeof window === "undefined")
		return Object.assign(() => {}, { entries: () => 0, unwind: async () => {} });
	let open = 0;
	let entries = 0;
	/** `history.go` calls of ours whose `popstate` has not arrived yet (no Navigation API, or the stale step-out). */
	let ownPops = 0;
	let waitPop: (() => void) | undefined;
	let running = false;
	/** The last run of `step`: settled when no traversal or push of the bridge is in flight. */
	let work = Promise.resolve();
	let stopped = false;
	// Navigation API: `keys[0]` is the page's own entry, `keys[k]` the entry after the k-th push. A close
	// traverses to an absolute key, so a user Back racing it can never make it overshoot (#858).
	const nav = window.navigation;
	const keys: string[] = [];
	/** The entry a close of ours is traversing to: the `popstate` that lands there is ours, not the user's Back. */
	let traversing: { key: string; landed(): void } | undefined;
	const currentKey = () => nav?.currentEntry?.key ?? "";
	/** Overlay entries between the page's own entry and where the browser is now; undefined when off our stack. */
	const depthNow = () => {
		const at = keys.indexOf(currentKey());
		return at < 0 ? undefined : at;
	};

	// A reload (or a restored tab) can leave an overlay entry under the current page with no layer
	// open: it must not reopen anything, and Back must not need two presses. Cross it, or step out of it.
	if (adapter.isStaleEntry?.() || isOverlayEntry()) ownPops += stepOffLoaded();

	/** Brings the browser to `target` and `entries` in line with where it ended up; a no-op when the user's Back already got there. */
	async function traverseTo(target: string) {
		if (currentKey() !== target) {
			const pop = Promise.withResolvers<void>();
			traversing = { key: target, landed: pop.resolve };
			try {
				await traverse(target);
				// Chromium settles `finished` before it fires the `popstate`, WebKit after. Pushing between the two
				// makes the late `popstate` look like the user's Back on the new entry (#2208).
				await atMostASecond(pop.promise);
			} catch {
				// Superseded (the user's Back, a link): where the browser is now is read below.
			} finally {
				traversing = undefined;
			}
		}
		entries = Math.min(depthNow() ?? open, entries);
	}

	function step() {
		if (!running) work = settle();
	}
	const leaving = watchLeaving(step, () => !open && !entries && !waitPop);

	async function settle() {
		running = true;
		try {
			for (;;) {
				if (open < entries && (await leaving.soon())) break;
				const action = overlayStep(open, entries);
				if (action === "idle" || stopped) break;
				if (action === "push") {
					if (nav && entries === 0) keys[0] = currentKey();
					entries++;
					await withPageInPlace(() => adapter.push(entries));
					markEntry(entries);
					if (nav) keys[entries] = currentKey();
				} else if (nav && keys[open] !== undefined) {
					await traverseTo(keys[open]);
				} else await goBackTo(open);
			}
		} finally {
			running = false;
		}
	}

	/** Gives back the entries above `to` with `history.go`; settles on its `popstate`, or after 1 s without one. */
	async function goBackTo(to: number) {
		const back = entries - to;
		entries = to;
		ownPops++;
		const { promise, resolve } = Promise.withResolvers<void>();
		waitPop = resolve;
		history.go(-back);
		await atMostASecond(promise);
		if (waitPop === resolve) ownPopDone();
	}

	function ownPopDone() {
		if (ownPops > 0) ownPops--;
		const resolve = waitPop;
		waitPop = undefined;
		resolve?.();
	}

	const onPop = () => {
		if (ownPops > 0) return ownPopDone();
		// Our own close arriving. A layer may have opened while it travelled (a Sheet's button that opens a
		// Dialog): the counts then agree and would read this as Back on the new layer (#1843). `traverseTo`
		// syncs `entries` once it settles, and the loop pushes the new layer's entry.
		if (traversing && currentKey() === traversing.key) return traversing.landed();
		// Navigation API: where the browser is now counts the entries left, whoever moved it (our traversal or a Back).
		const depth = depthNow();
		// The user's Back. With a layer closed and its entry not yet given back (`entries > open`) it is that close's
		// traversal and the page stays (#858); otherwise it consumed an open layer's entry: close it.
		if (entries > open) {
			entries = depth ?? entries - 1;
			return;
		}
		// No entry held: the `popstate` is the page's (a router undoing a Back it cancelled, #2850).
		if (entries === 0) return;
		entries = depth ?? entries - 1;
		if (!dismissTopLayer()) step(); // one that cannot be dismissed keeps its entry
	};

	const offLayers = onLayerChange(({ layers }) => {
		open = layers.filter((l) => l.kind === "modal" && l.history).length;
		step();
	});
	window.addEventListener("popstate", onPop);

	const stop = () => {
		stopped = true;
		leaving.stop();
		offLayers();
		window.removeEventListener("popstate", onPop);
	};
	return Object.assign(stop, {
		entries: () => entries,
		async unwind() {
			// A close in the same handler may already be giving the entry back: a second traversal would leave
			// the page (#2209).
			while (running) await work;
			if (entries > 0) await goBackTo(0);
		},
	});
}
