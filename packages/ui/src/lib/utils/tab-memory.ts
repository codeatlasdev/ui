import type { Routes } from "./routes.js";
import { restoreScroll } from "./scroll-restore.js";

/** Where each tab was left: its last route and the scroll there. Keyed by tab root. */
export type TabStacks = Record<string, { path: string; scroll: number }>;

/** What a tap on a tab does: go to `to` (and put the scroll back to `scroll`), or scroll the page to the top. */
export type TabMove = { to: string; scroll: number } | { top: true };

// A root with a trailing slash ("/app/users/", static hosting) is a prefix as it is; "/" only matches itself.
const underRoot = (root: string, path: string) =>
	path === root || (root !== "/" && path.startsWith(root.endsWith("/") ? root : `${root}/`));

/** The tab `path` lives under: the longest root that is the path or a parent of it. The "/" tab is only "/". */
export function tabOf(roots: readonly string[], path: string): string | undefined {
	let best: string | undefined;
	for (const r of roots)
		if (underRoot(r, path) && (best === undefined || r.length > best.length)) best = r;
	return best;
}

/**
 * The decision behind tab memory. A tap is a navigation to a tab root: from another tab it returns to the
 * last screen of that tab (leaving the current one remembered, scroll included); on the tab it is in it goes
 * to the root, and at the root it scrolls to the top. Any other navigation passes through. Updates `mem`.
 */
export function decideTab(
	mem: TabStacks,
	roots: readonly string[],
	from: string,
	to: string,
	scroll: number,
	owner: (path: string) => string | undefined = (path) => tabOf(roots, path)
): TabMove {
	if (!roots.includes(to)) return { to, scroll: 0 };
	const fromTab = owner(from);
	if (fromTab === to) return from === to ? { top: true } : { to, scroll: 0 };
	if (fromTab) mem[fromTab] = { path: from, scroll };
	const saved = mem[to];
	return saved ? { to: saved.path, scroll: saved.scroll } : { to, scroll: 0 };
}

export interface TabMemoryOptions {
	/** Tab root paths (a tab owns every path under it), or the route registry: its `tabs()` own what `tabRoot` leads to. */
	roots: readonly string[] | Routes;
	/** Where the stacks live. Default `sessionStorage` (one tab session); `null` keeps them in memory only. */
	storage?: Pick<Storage, "getItem" | "setItem"> | null;
	key?: string;
	/** The scrolling element's position. Default: the shell's content region when it scrolls, else the window. */
	scroll?: { get(): number; set(y: number): void };
	/** Runs `fn` once the new route is on screen. Default `requestAnimationFrame`. */
	after?: (fn: () => void) => void;
}

export interface TabMemory {
	/**
	 * A navigation to `to` made while on `from`: what a tap on a bottom-nav tab does (see `decideTab`).
	 * `go` is the router's navigate (`goto`); it is not called when the tap only scrolls to the top.
	 */
	visit(from: string, to: string, go: (path: string) => void | Promise<void>): Promise<void>;
	/**
	 * `visit` bound to the router: the `onNavigate` of the shell or of a `BottomNav`. `current` returns the
	 * route the user is on now (`() => page.url.pathname`). A tab switch (`via` `"tab"`, or none) is a `visit`;
	 * a link inside a tab (`"link"`: a sidebar item, a More row) goes where it points (#1884).
	 */
	navigate(
		go: (path: string) => void | Promise<void>,
		current: () => string
	): (path: string, via?: "tab" | "link") => Promise<void>;
}

function shellScroll(): { get(): number; set(y: number): void } {
	const el = () => {
		const region = document.querySelector<HTMLElement>(".ca-shell__content");
		return region && region.scrollHeight > region.clientHeight ? region : document.scrollingElement;
	};
	return { get: () => el()?.scrollTop ?? 0, set: (y) => el()?.scrollTo({ top: y }) };
}

/**
 * Per-tab memory for the mobile bottom navigation: switching tabs returns to where the tab was left (route
 * and scroll, waiting up to 3s for late content unless the user scrolls), tapping the tab you are on goes to its
 * root, and tapping it at the root scrolls to the top.
 * Opt-in: nothing of it is bundled unless you import it.
 *
 *   const tabs = createTabMemory({ roots: routes });
 *   <AppShellLayout onNavigate={tabs.navigate(goto, () => page.url.pathname)} … />
 */
export function createTabMemory(options: TabMemoryOptions): TabMemory {
	const { key = "ca-tab-memory", after = (fn) => requestAnimationFrame(fn) } = options;
	const registry = Array.isArray(options.roots) ? undefined : (options.roots as Routes);
	const roots = registry?.tabs() ?? (options.roots as readonly string[]);
	// The `parent` chain first; a screen it does not place falls back to the path prefix.
	const owner = (path: string) => {
		const tab = registry?.tabRoot(path);
		return roots.find((r) => r === tab || r === `${tab}/`) ?? tabOf(roots, path);
	};
	let stop: (() => void) | undefined;
	const store = options.storage === undefined ? sessionStorage : options.storage;
	let mem: TabStacks = {};
	const memory: TabMemory = {
		async visit(from, to, go) {
			stop?.();
			const view = options.scroll ?? shellScroll();
			try {
				mem = JSON.parse(store?.getItem(key) ?? "null") ?? mem;
			} catch {}
			const move = decideTab(mem, roots, from, to, view.get(), owner);
			try {
				store?.setItem(key, JSON.stringify(mem));
			} catch {}
			if ("top" in move) return view.set(0);
			await go(move.to);
			if (move.scroll > 0) after(() => (stop = restoreScroll(view, move.scroll)));
		},
		navigate: (go, current) => async (path, via) => {
			if (via === "link") await go(path);
			else await memory.visit(current(), path, go);
		},
	};
	return memory;
}
