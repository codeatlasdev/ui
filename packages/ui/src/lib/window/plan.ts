// ─── Window chrome plan (#1315) ───────────────────────────────────────────────────────────────────
// One title row, drawn by the page, on every OS. This decides what the row holds from a probe the app
// passes in; it never reads `navigator.platform` (a Tauri or Electron shell knows the OS and the
// desktop's button layout better than a user agent does). Pure: no DOM, no Svelte.

export type WindowOS = "macos" | "windows" | "linux";
export type CaptionButton = "minimize" | "maximize" | "close";

/** What the shell knows about the window. */
export interface WindowProbe {
	os: WindowOS;
	/** A tiling window manager (Hyprland, Sway, i3): it owns the window, so the page draws no buttons. */
	tiling?: boolean;
	/** GNOME's `gtk-decoration-layout` or KDE's `ButtonsOnLeft`/`ButtonsOnRight` as one string: `"close:minimize,maximize"`. Linux only. */
	buttonLayout?: string;
	/** `prefers-reduced-transparency: reduce`: the row is drawn opaque. */
	prefersReducedTransparency?: boolean;
}

export interface CaptionSides {
	start: CaptionButton[];
	end: CaptionButton[];
}

export interface WindowChromePlan {
	/** `overlay` on macOS (the traffic lights sit inside the page's row); `none` elsewhere: the shell sets `decorations: false`. */
	nativeTitleBar: "overlay" | "none";
	/** `true` only where the system draws it, at the top of the screen (macOS). No window carries a menubar band. */
	nativeMenubar: boolean;
	/** Page-drawn caption buttons by side. Empty on macOS (the system's) and under a tiling manager. */
	captions: CaptionSides;
	/** Glyph set: Windows 11 metrics, GNOME symbolic circles, or the system's own (macOS draws none). */
	glyphs: "mac" | "windows" | "symbolic";
	/** The `⋯` app menu lives in the row: everywhere the system draws no menubar. */
	appMenuInRow: boolean;
	/** Double-click on the row maximizes or restores the window. */
	doubleClickMaximizes: boolean;
	/** Draw the row without translucency. */
	opaque: boolean;
}

const WINDOWS_LAYOUT: CaptionSides = { start: [], end: ["minimize", "maximize", "close"] };

const isCaption = (w: string): w is CaptionButton =>
	w === "minimize" || w === "maximize" || w === "close";

/**
 * Parses a `gtk-decoration-layout` string. `:` splits the left side from the right; a string without one
 * puts every button on the right. `appmenu`, `icon`, `spacer` and unknown words are dropped, as are repeats.
 */
export function parseButtonLayout(layout: string): CaptionSides {
	const side = (text: string): CaptionButton[] => {
		const out: CaptionButton[] = [];
		for (const raw of text.split(",")) {
			const word = raw.trim().toLowerCase();
			if (isCaption(word) && !out.includes(word)) out.push(word);
		}
		return out;
	};
	const colon = layout.indexOf(":");
	return colon < 0
		? { start: [], end: side(layout) }
		: { start: side(layout.slice(0, colon)), end: side(layout.slice(colon + 1)) };
}

/** What the page draws and what the system owns, per the rules of the window chrome contract. */
export function windowChrome(probe: WindowProbe): WindowChromePlan {
	const { os, tiling = false } = probe;
	const mac = os === "macos";
	let captions: CaptionSides = { start: [], end: [] };
	if (!mac && !tiling) {
		if (os === "linux") {
			const parsed = parseButtonLayout(probe.buttonLayout ?? "");
			captions = parsed.start.length + parsed.end.length > 0 ? parsed : WINDOWS_LAYOUT;
		} else captions = WINDOWS_LAYOUT;
	}
	return {
		nativeTitleBar: mac ? "overlay" : "none",
		nativeMenubar: mac,
		captions,
		glyphs: mac ? "mac" : os === "windows" ? "windows" : "symbolic",
		appMenuInRow: !mac,
		doubleClickMaximizes: !tiling,
		opaque: probe.prefersReducedTransparency === true,
	};
}
