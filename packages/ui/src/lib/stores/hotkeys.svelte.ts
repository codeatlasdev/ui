// ─── Hotkeys: a registry that binds keys ──────────────────────────────────────
// One `keydown` listener on the document, added with the first hotkey and removed with the last. A hotkey belongs
// to a scope (`global` by default); the scope stack decides which ones answer, and an open modal silences the
// global ones, so a shortcut of the page never fires under a dialog. A space separates the keys of a sequence
// (`g i`): the first key arms it, the next one within `SEQUENCE_MS` completes it.

import { untrack } from "svelte";
import { modalBlocks } from "../primitives/layer.js";
import { devWarn } from "../utils/dev-warn.js";
import { isApplePlatform } from "../utils/shortcut.js";

export interface HotkeyOptions {
	/**
	 * Platform-neutral keys: `mod+k`, `ctrl+shift+m`, `alt+arrowup`, `escape`, `[`. `mod` is Command on Apple platforms and Control elsewhere.
	 * A space makes a sequence: `g i` is G, then I within a second. A key that starts a sequence is consumed, so
	 * do not also bind it alone.
	 */
	keys: string;
	handler: (event: KeyboardEvent) => void;
	/** Where it applies. `global` always; any other name only while `hotkeys.pushScope(name)` holds. @default "global" */
	scope?: string;
	/** What it does, for the shortcuts dialog. A hotkey without one is bound but not listed. */
	description?: string;
	/** Also fires while the focus is in a text field, a select or an editable region. @default false */
	allowInInput?: boolean;
	/** A global hotkey that still fires while a modal is open. Scoped hotkeys always do. @default false */
	allowInModal?: boolean;
	/** Calls `preventDefault()` on the event it handled. @default true */
	preventDefault?: boolean;
}

export interface HotkeyInfo {
	keys: string;
	scope: string;
	description?: string;
}

interface Chord {
	key: string;
	mod: boolean;
	ctrl: boolean;
	alt: boolean;
	shift: boolean;
}

interface Entry extends HotkeyOptions {
	id: number;
	scope: string;
	/** One chord, or the chords of a sequence in order. */
	chords: Chord[];
}

/** How long a sequence waits for its next key. */
const SEQUENCE_MS = 1000;
/** A modifier pressed on its own (Shift before `?`) neither completes nor breaks a sequence. */
const MODIFIER_KEY = /^(Shift|Control|Alt|AltGraph|Meta|CapsLock)$/;

/** `"g  shift + ?"` → `["g", "shift+?"]`: spaces around `+` stay inside a chord, any other space splits. */
const steps = (spec: string) =>
	spec
		.trim()
		.replace(/\s*\+\s*/g, "+")
		.split(/\s+/);

const GLOBAL = "global";
const ALIAS: Record<string, string> = {
	esc: "escape",
	up: "arrowup",
	down: "arrowdown",
	left: "arrowleft",
	right: "arrowright",
	del: "delete",
	return: "enter",
	space: " ",
	spacebar: " ",
};

function parse(spec: string): Chord {
	const chord: Chord = { key: "", mod: false, ctrl: false, alt: false, shift: false };
	for (const raw of spec.split("+")) {
		const part = raw.trim().toLowerCase();
		if (!part && !chord.key) {
			// "mod++" is the plus key
			chord.key = "+";
			continue;
		}
		if (part === "mod" || part === "cmd" || part === "command" || part === "meta") chord.mod = true;
		else if (part === "ctrl" || part === "control") chord.ctrl = true;
		else if (part === "alt" || part === "option" || part === "opt") chord.alt = true;
		else if (part === "shift") chord.shift = true;
		else if (part) chord.key = ALIAS[part] ?? part;
	}
	return chord;
}

/** Letters and digits can ask for Shift; a symbol (`?`, `[`) is typed with whatever the layout needs. */
const isSymbol = (key: string) => key.length === 1 && !/[a-z0-9]/.test(key);

function matches(c: Chord, e: KeyboardEvent, apple: boolean): boolean {
	if (e.metaKey !== (c.mod && apple)) return false;
	if (e.ctrlKey !== (c.ctrl || (c.mod && !apple))) return false;
	if (e.altKey !== c.alt) return false;
	if (!isSymbol(c.key) && e.shiftKey !== c.shift) return false;
	const key = e.key.toLowerCase();
	if (key === c.key) return true;
	// Option rewrites the typed character (Option+K is "˚"): the physical key still says which one it was.
	return e.altKey && (e.code === `Key${c.key.toUpperCase()}` || e.code === `Digit${c.key}`);
}

const TEXT_INPUT =
	/^(text|search|email|url|tel|password|number|date|datetime-local|month|time|week)$/;

function typing(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	if (target.isContentEditable || target.getAttribute("contenteditable") === "true") return true;
	if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
	return target instanceof HTMLInputElement && TEXT_INPUT.test(target.type);
}

function createHotkeys() {
	let entries = $state.raw<Entry[]>([]);
	let scopes = $state.raw<{ id: number; name: string }[]>([]);
	let next = 0;

	// The sequences whose first `step` chords were just typed, and when the last of them was.
	let pending: { entries: Entry[]; step: number; at: number } | null = null;

	function onKeydown(e: KeyboardEvent) {
		if (e.defaultPrevented || e.isComposing) return;
		const apple = isApplePlatform();
		const inField = typing(e.target);
		const modal = modalBlocks();
		const active = [GLOBAL, ...scopes.map((s) => s.name)];
		// -1 when the entry cannot answer here: scope off, typing in a field, or a global one under a modal.
		const rank = (entry: Entry) => {
			if (inField && !entry.allowInInput) return -1;
			if (modal && entry.scope === GLOBAL && !entry.allowInModal) return -1;
			return active.lastIndexOf(entry.scope);
		};
		let candidates = entries;
		let step = 0;
		if (pending) {
			if (MODIFIER_KEY.test(e.key)) return;
			const armed = pending;
			pending = null;
			const live = armed.entries.filter((x) => entries.includes(x));
			if (
				Date.now() - armed.at <= SEQUENCE_MS &&
				live.some((x) => matches(x.chords[armed.step], e, apple))
			) {
				candidates = live;
				step = armed.step;
			}
		}
		const hit = candidates.filter((x) => rank(x) >= 0 && matches(x.chords[step], e, apple));
		if (hit.length === 0) return;
		const longer = hit.filter((x) => x.chords.length > step + 1);
		if (longer.length > 0) {
			// A key that starts a sequence is the sequence's, even if the same key is also bound alone.
			pending = { entries: longer, step: step + 1, at: Date.now() };
			e.preventDefault();
			return;
		}
		let best: Entry | undefined;
		for (const entry of hit) if (!best || rank(entry) >= rank(best)) best = entry;
		if (!best) return;
		if (best.preventDefault !== false) e.preventDefault();
		best.handler(e);
	}

	function attach() {
		if (typeof document === "undefined") return;
		if (entries.length === 0) document.addEventListener("keydown", onKeydown);
	}

	// Commands, not reads: called from an `$effect`, reading the lists they rewrite would loop it (#1478).
	const register = (options: HotkeyOptions): (() => void) => untrack(() => add(options));

	function add(options: HotkeyOptions): () => void {
		const scope = options.scope ?? GLOBAL;
		const chords = steps(options.keys).map(parse);
		const normalized = steps(options.keys.toLowerCase()).join(" ");
		if (
			entries.some((x) => x.scope === scope && steps(x.keys.toLowerCase()).join(" ") === normalized)
		)
			devWarn(
				`hotkey:${scope}:${normalized}`,
				`hotkey "${normalized}" is registered more than once in scope "${scope}"; the last one answers. Give one of them another scope or other keys.`
			);
		attach();
		const entry: Entry = { ...options, scope, chords, id: next++ };
		entries = [...entries, entry];
		return () =>
			untrack(() => {
				if (!entries.includes(entry)) return;
				entries = entries.filter((x) => x !== entry);
				if (entries.length === 0 && typeof document !== "undefined")
					document.removeEventListener("keydown", onKeydown);
			});
	}

	function pushScope(name: string): () => void {
		return untrack(() => {
			const token = { id: next++, name };
			scopes = [...scopes, token];
			return () =>
				untrack(() => {
					scopes = scopes.filter((s) => s !== token);
				});
		});
	}

	return {
		register,
		pushScope,
		/** What is registered, in registration order. Reactive. */
		get list(): readonly HotkeyInfo[] {
			return entries.map(({ keys, scope, description }) => ({ keys, scope, description }));
		},
		/** The scope stack, `global` first. Reactive. */
		get scopes(): readonly string[] {
			return [GLOBAL, ...scopes.map((s) => s.name)];
		},
	};
}

/**
 * The hotkeys registry. `hotkeys.register({ keys: "mod+k", handler })` binds a key and returns the function that
 * removes it (return it from an `$effect`, so nothing outlives the component). `hotkeys.pushScope("composer")`
 * turns a scope on until the returned function is called; the topmost scope with a match answers alone. Keys
 * typed in a field are ignored unless `allowInInput`, global hotkeys stay quiet under a modal, and a second
 * hotkey on the same keys and scope warns in development. `hotkeys.list` feeds `<ShortcutsDialog />`.
 */
export const hotkeys = createHotkeys();

/** Same as `hotkeys.register`. */
export const registerHotkey = hotkeys.register;
