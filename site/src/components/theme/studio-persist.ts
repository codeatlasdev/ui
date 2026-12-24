// Where the studio's theme lives between visits: the `#t=` address, the saved editor and the compiled
// preview CSS of the open share code (replayed by scripts/theme-boot.ts). Browser only.

import { ISLAND_CACHE_PREFIX as ISLAND_CACHE } from "~/lib/theme-keys";
import { islandCSS } from "./studio-output";
import {
	decodeState,
	encodeState,
	FRESH_STATE,
	sanitizeState,
	type StudioState,
} from "./studio-state";

const EDITOR_KEY = "ca-studio-editor";

/** The state the URL or storage holds, read in the browser only; the server and a bare visit start from the default. */
export function startState(): StudioState | null {
	if (typeof location === "undefined") return null;
	const fromUrl = /[#&]t=(v\d+\.[\w-]+)/.exec(location.hash)?.[1];
	const shared = fromUrl ? decodeState(fromUrl) : null;
	if (shared) return shared;
	try {
		const raw = localStorage.getItem(EDITOR_KEY);
		return raw ? sanitizeState(JSON.parse(raw)) : null;
	} catch {
		return null; // corrupt or private mode: fall back to the default
	}
}

export function saveState(theme: StudioState): void {
	const code = encodeState(theme);
	const hash = code === encodeState(FRESH_STATE) ? "" : `#t=${code}`;
	try {
		localStorage.setItem(EDITOR_KEY, JSON.stringify(theme));
	} catch {
		/* quota or private mode */
	}
	const url = location.pathname + location.search + hash;
	if (url !== location.pathname + location.search + location.hash)
		window.history.replaceState(null, "", url);
	cacheIsland(theme, code, hash !== "");
}

/** Keep the compiled preview CSS of the open share code, so the next visit paints it from the first frame. Only the open one is kept. */
function cacheIsland(theme: StudioState, code: string, shared: boolean) {
	try {
		for (let i = localStorage.length - 1; i >= 0; i--) {
			const k = localStorage.key(i);
			if (k?.startsWith(ISLAND_CACHE) && k !== ISLAND_CACHE + code) localStorage.removeItem(k);
		}
		if (shared) localStorage.setItem(ISLAND_CACHE + code, islandCSS(theme));
	} catch {
		/* quota or private mode */
	}
}
