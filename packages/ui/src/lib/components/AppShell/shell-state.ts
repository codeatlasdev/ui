/**
 * AppShell state across page loads. On an MPA (Astro, a full reload) every navigation is a new
 * document, so the shell would reopen at its defaults: panel, module, expanded groups and the
 * panel scroll. This module keeps them in storage and `shellScript()` puts them back before the
 * first paint, on the same model as `theme-script.ts`.
 *
 * - `localStorage["ca-shell"]`: `{ panel, module, panelWidth, sections }` (durable preferences).
 * - `sessionStorage["ca-shell-scroll"]`: `{ [moduleId]: scrollTop }` (per tab, like DocsShell).
 *
 * Every stored value is validated on read and discarded when malformed, like `theme-script.ts`.
 * `restoreShell` is inlined by `shellScript`: keep it self-contained (no imports, no outer refs).
 */

import { PANEL_MAX_WIDTH, PANEL_MIN_WIDTH } from "./types.js";

export const SHELL_KEY = "ca-shell";
export const SHELL_SCROLL_KEY = "ca-shell-scroll";
/** Key written by AppShellLayout before `ca-shell` existed (`"true"` / `"false"`). */
export const LEGACY_PANEL_KEY = "ca-panel-open";

export interface ShellState {
	/** Panel open (`true`) or collapsed to the rail (`false`); `undefined` when never stored. */
	panel?: boolean;
	/** `id` of the module selected in the rail; `undefined` when never stored. */
	module?: string;
	/** Panel width in px the user dragged it to (`resizablePanel`); `undefined` when never resized. */
	panelWidth?: number;
	/**
	 * Section key (`sectionKey`: `<module id>/<label>`) → open. Only sections the user toggled are
	 * present. A bare `<label>` key is what versions before #1173 stored; it is still read.
	 */
	sections: Record<string, boolean>;
}

/** Parsed JSON that is a plain object (not null, not an array), else `null`. */
function parseObject(raw: string | null): object | null {
	if (raw === null) return null;
	try {
		const v: unknown = JSON.parse(raw);
		return typeof v === "object" && v !== null && !Array.isArray(v) ? v : null;
	} catch {
		return null;
	}
}

/** Narrows an untrusted object to a `ShellState`, dropping every field of the wrong type. */
export function parseShellState(raw: object): ShellState {
	const state: ShellState = { sections: {} };
	if ("panel" in raw && typeof raw.panel === "boolean") state.panel = raw.panel;
	if ("module" in raw && typeof raw.module === "string" && raw.module) state.module = raw.module;
	if ("panelWidth" in raw && typeof raw.panelWidth === "number" && Number.isFinite(raw.panelWidth))
		state.panelWidth = raw.panelWidth;
	if ("sections" in raw && typeof raw.sections === "object" && raw.sections !== null)
		for (const [label, open] of Object.entries(raw.sections))
			if (typeof open === "boolean") state.sections[label] = open;
	return state;
}

/** Stored state; an invalid entry is removed. Never throws (SSR, private mode). */
export function readShellState(): ShellState {
	try {
		const raw = localStorage.getItem(SHELL_KEY);
		const parsed = parseObject(raw);
		if (parsed) return parseShellState(parsed);
		if (raw !== null) localStorage.removeItem(SHELL_KEY);
		const legacy = localStorage.getItem(LEGACY_PANEL_KEY);
		if (legacy === "true" || legacy === "false") return { panel: legacy === "true", sections: {} };
	} catch {}
	return { sections: {} };
}

/** Merges `patch` into the stored state. Never throws. */
export function writeShellState(patch: Partial<ShellState>): void {
	try {
		const next = readShellState();
		if (patch.panel !== undefined) next.panel = patch.panel;
		if (patch.module !== undefined) next.module = patch.module;
		if (patch.panelWidth !== undefined) next.panelWidth = patch.panelWidth;
		if (patch.sections) Object.assign(next.sections, patch.sections);
		localStorage.setItem(SHELL_KEY, JSON.stringify(next));
	} catch {}
}

/**
 * Key of a panel section: its module `id` and `label` (`"crm/Cadastros"`), so the same label in two
 * modules is two sections (#1173). Without a module (a bare `SectionGroup`) it is the label alone.
 */
export function sectionKey(moduleId: string | undefined, label: string): string {
	return moduleId ? `${moduleId}/${label}` : label;
}

/**
 * Stored open state of a section, `undefined` when the user never toggled it. Falls back to the
 * label-only key written before #1173 (one value shared by every module with that label), so an
 * upgrade keeps what users chose; their next toggle writes the per-module key.
 */
export function readSectionOpen(moduleId: string | undefined, label: string): boolean | undefined {
	const { sections } = readShellState();
	return sections[sectionKey(moduleId, label)] ?? sections[label];
}

/** Stores the open state of a section under its per-module key. Never throws. */
export function writeSectionOpen(moduleId: string | undefined, label: string, open: boolean): void {
	writeShellState({ sections: { [sectionKey(moduleId, label)]: open } });
}

/** Saved `.ca-panel__nav` scrollTop per module id. Invalid entries are dropped. */
export function readShellScroll(): Record<string, number> {
	const out: Record<string, number> = {};
	try {
		const raw = sessionStorage.getItem(SHELL_SCROLL_KEY);
		const parsed = parseObject(raw);
		if (!parsed) {
			if (raw !== null) sessionStorage.removeItem(SHELL_SCROLL_KEY);
			return out;
		}
		for (const [id, top] of Object.entries(parsed))
			if (typeof top === "number" && Number.isFinite(top) && top >= 0) out[id] = top;
	} catch {}
	return out;
}

export function saveShellScroll(moduleId: string, top: number): void {
	try {
		const all = readShellScroll();
		all[moduleId] = Math.round(top);
		sessionStorage.setItem(SHELL_SCROLL_KEY, JSON.stringify(all));
	} catch {}
}

/**
 * Body of the inline script. Reads the same keys with the same validation as the functions above
 * (it cannot import them) and:
 * 1. sets `data-ca-panel="open|closed"` and `data-ca-module="<id>"` on `<html>` so CSS can paint
 *    the stored layout before any JS runs;
 * 2. when the shell has a resizable panel (`resize`), sets `--ca-panel-w-stored` on `<html>` to the
 *    stored panel width (clamped to `min`..`max`) so the panel and the content offset paint at
 *    that width before hydration;
 * 3. with `autoCollapseBelow`, paints the panel closed when the window is narrower (the stored
 *    preference stays as it is);
 * 4. restores the scroll of `.ca-panel__nav` (the node is already parsed: the script sits right
 *    after the sidebar markup) for the stored module.
 * The script does not know the shell's modules (they may differ between the server and the
 * client, and the `{@html}` text must not): the stored module is written unvalidated and the
 * component clears it after hydration when it is not one of its modules.
 */
export function restoreShell(
	keys: [string, string, string],
	nav: Element | null,
	resize: [number, number] | null,
	below: number | null = null
): void {
	try {
		const h = document.documentElement;
		let panel = true;
		let mod = "";
		let width = 0;
		try {
			const raw = localStorage.getItem(keys[0]);
			let v: unknown = null;
			try {
				v = JSON.parse(raw as string);
			} catch {}
			if (typeof v === "object" && v !== null && !Array.isArray(v)) {
				if ("panel" in v && typeof v.panel === "boolean") panel = v.panel;
				if ("module" in v && typeof v.module === "string") mod = v.module;
				if (
					resize &&
					"panelWidth" in v &&
					typeof v.panelWidth === "number" &&
					Number.isFinite(v.panelWidth)
				)
					width = Math.min(resize[1], Math.max(resize[0], Math.round(v.panelWidth)));
			} else {
				if (raw !== null) localStorage.removeItem(keys[0]);
				const legacy = localStorage.getItem(keys[2]);
				if (legacy === "true" || legacy === "false") panel = legacy === "true";
			}
		} catch {}
		// `autoCollapseBelow`: narrower than the breakpoint the session starts closed; storage is not touched.
		if (below && innerWidth < below) panel = false;
		h.setAttribute("data-ca-panel", panel ? "open" : "closed");
		if (mod) h.setAttribute("data-ca-module", mod);
		else h.removeAttribute("data-ca-module");
		if (width) h.style.setProperty("--ca-panel-w-stored", `${width}px`);
		else h.style.removeProperty("--ca-panel-w-stored");
		if (nav) {
			try {
				const s: unknown = JSON.parse(sessionStorage.getItem(keys[1]) as string);
				// Nothing stored: the module the server rendered (`data-ca-module` on the nav, #826).
				const key = mod || nav.getAttribute("data-ca-module");
				const top =
					key && typeof s === "object" && s !== null ? (s as Record<string, unknown>)[key] : null;
				if (typeof top === "number" && Number.isFinite(top) && top >= 0 && nav.scrollTop === 0)
					nav.scrollTop = top;
			} catch {}
		}
	} catch {}
}

/**
 * Inline `<script>` placed right after the sidebar in the server markup. Built here, not in the
 * component's markup: Vite's dependency scan would read a `<script>` there as a script block
 * (tests/svelte-script-tags.test.ts).
 */
export function shellScript(resizable = false, collapseBelow?: number): string {
	const keys = [SHELL_KEY, SHELL_SCROLL_KEY, LEGACY_PANEL_KEY];
	const resize = resizable ? [PANEL_MIN_WIDTH, PANEL_MAX_WIDTH] : null;
	const nav = `document.currentScript.previousElementSibling.querySelector(".ca-panel__nav")`;
	return `<script>(${restoreShell})(${JSON.stringify(keys)},${nav},${JSON.stringify(resize)},${JSON.stringify(collapseBelow ?? null)})</script>`;
}
