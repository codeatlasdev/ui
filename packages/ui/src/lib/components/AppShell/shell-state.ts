/**
 * AppShell state across page loads. On an MPA (Astro, a full reload) every navigation is a new
 * document, so the shell would reopen at its defaults: panel, module, expanded groups and the
 * panel scroll. This module keeps them in storage and `shellScript()` (shell-script.ts) puts them back before the
 * first paint, on the same model as `theme-script.ts`.
 *
 * - `localStorage["ca-shell"]`: `{ panel, module, panelWidth, sections }` (durable preferences).
 * - `sessionStorage["ca-shell-scroll"]`: `{ [moduleId]: scrollTop }` (per tab, like DocsShell).
 *
 * Every stored value is validated on read and discarded when malformed, like `theme-script.ts`.
 */

import { PANEL_MAX_WIDTH, PANEL_MIN_WIDTH } from "./types.js";

export const SHELL_KEY = "ca-shell";
export const SHELL_SCROLL_KEY = "ca-shell-scroll";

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

/**
 * The plain object stored under `key`; an entry that is anything else is removed. Like `parseShellState`, the inline
 * script carries its text (`shellScript`): no imports, no outer refs.
 */
export function readStored(store: Storage, key: string): Record<string, unknown> | undefined {
	const raw = store.getItem(key);
	if (raw === null) return;
	try {
		const v = JSON.parse(raw);
		if (typeof v === "object" && v && !Array.isArray(v)) return v;
	} catch {}
	store.removeItem(key);
}

/** Narrows the stored object to a `ShellState`, dropping every field of the wrong type. */
export function parseShellState(raw: Record<string, unknown> = {}): ShellState {
	const state: ShellState = { sections: {} };
	if (typeof raw.panel === "boolean") state.panel = raw.panel;
	if (typeof raw.module === "string" && raw.module) state.module = raw.module;
	if (Number.isFinite(raw.panelWidth)) state.panelWidth = raw.panelWidth as number;
	for (const [label, open] of Object.entries(raw.sections ?? {}))
		if (typeof open === "boolean") state.sections[label] = open;
	return state;
}

/** Stored state; an invalid entry is removed. Never throws (SSR, private mode). */
export function readShellState(): ShellState {
	try {
		return parseShellState(readStored(localStorage, SHELL_KEY));
	} catch {}
	return { sections: {} };
}

/** Merges `patch` into the stored state. Never throws. */
export function writeShellState(patch: Partial<ShellState>): void {
	try {
		const next = readShellState();
		for (const [key, value] of Object.entries(patch))
			if (value !== undefined && key !== "sections") Object.assign(next, { [key]: value });
		Object.assign(next.sections, patch.sections);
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
		for (const [id, top] of Object.entries(readStored(sessionStorage, SHELL_SCROLL_KEY) ?? {}))
			if (Number.isFinite(top) && (top as number) >= 0) out[id] = top as number;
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
