import { storageGet, storageRemove, storageSet } from "../../utils/local-storage.js";

/** What a trigger's `items` returns and the list shows: an id, the text to show and insert, anything else you carry. */
export interface ComposerSuggestion {
	id: string | number;
	label: string;
	/** Secondary text on the option (a handle, a role, a shortcode). */
	hint?: string;
}

/**
 * One autocomplete: typing `char` at the start of a word opens a list of `items(query)`. Choosing one replaces
 * the typed `char` + query with `insert(item)`, by default `char + label + " "`. Return a token the app can
 * serialize instead (`<@42> `): the field then holds the token, and the app renders it when it shows the message.
 */
export interface ComposerTrigger<T extends ComposerSuggestion = ComposerSuggestion> {
	/** The character that opens the list, for example `@` or `:`. */
	char: string;
	/** Suggestions for what was typed after `char` (empty string right after it). May be async: a late answer to an old query is dropped. */
	items(query: string): readonly T[] | Promise<readonly T[]>;
	/** The text that replaces `char` + query. Default: `char + item.label + " "`. */
	insert?(item: T): string;
	/** A suggestion was chosen, after it was inserted. */
	onselect?(item: T): void;
	/** Accessible name of the list. */
	label?: string;
	/** Characters of query before the list opens. Default 0 (right after the character). */
	minQuery?: number;
}

export interface FoundTrigger {
	char: string;
	/** What was typed after the character, up to the caret. */
	query: string;
	/** Index of the character in the text. */
	start: number;
}

/**
 * The trigger the caret is in: a `char` that starts the text or follows whitespace, with no whitespace between it
 * and the caret. `@ana` after "hi " is found at `start` 3; an e-mail `a@b.c` is not (the `@` follows a letter).
 */
export function findTrigger(
	text: string,
	caret: number,
	chars: readonly string[]
): FoundTrigger | null {
	for (let i = caret - 1; i >= 0; i--) {
		const c = text[i];
		if (/\s/.test(c)) return null;
		if (chars.includes(c) && (i === 0 || /\s/.test(text[i - 1]))) {
			return { char: c, query: text.slice(i + 1, caret), start: i };
		}
	}
	return null;
}

/** Replaces `start..caret` with `insertion`; returns the new text and where the caret goes (right after it). */
export function applyTrigger(
	text: string,
	caret: number,
	start: number,
	insertion: string
): { text: string; caret: number } {
	return {
		text: text.slice(0, start) + insertion + text.slice(caret),
		caret: start + insertion.length,
	};
}

/** Whether `key` event sends for the configured mode. Enter during an IME composition never sends. */
export function sendsOn(
	mode: "enter" | "mod-enter",
	e: Pick<KeyboardEvent, "key" | "shiftKey" | "ctrlKey" | "metaKey" | "isComposing" | "keyCode">
): boolean {
	if (e.key !== "Enter" || e.isComposing || e.keyCode === 229) return false;
	if (mode === "mod-enter") return e.ctrlKey || e.metaKey;
	return !e.shiftKey && !e.ctrlKey && !e.metaKey;
}

// ─── Drafts ──────────────────────────────────────────────────────────────────

const DRAFT_PREFIX = "ca-ui.draft.";
const DRAFT_VERSION = 1;

/** The saved draft for `key`, or `""`. A value written by another version of the format is ignored. */
export function readDraft(key: string): string {
	const v = storageGet<{ v?: number; text?: unknown } | null>(DRAFT_PREFIX + key, null);
	return v && v.v === DRAFT_VERSION && typeof v.text === "string" ? v.text : "";
}

/** Saves `text` as the draft of `key`; an empty text removes it. Quota errors are swallowed (the draft is optional). */
export function writeDraft(key: string, text: string): void {
	if (text === "") storageRemove(DRAFT_PREFIX + key);
	else storageSet(DRAFT_PREFIX + key, { v: DRAFT_VERSION, text, at: Date.now() });
}

export function clearDraft(key: string): void {
	storageRemove(DRAFT_PREFIX + key);
}

/** Removes every saved draft (a sign-out): drafts belong to the person who wrote them. */
export function clearDrafts(): void {
	try {
		for (const k of Object.keys(localStorage))
			if (k.startsWith(DRAFT_PREFIX)) localStorage.removeItem(k);
	} catch {
		// Storage is blocked: nothing was saved.
	}
}

// ─── Typing throttle ─────────────────────────────────────────────────────────

/** Calls `fn` at once, then at most every `every` ms while it keeps being called: the "is typing" signal. */
export function createTypingThrottle(fn: () => void, every = 8000, now: () => number = Date.now) {
	let last = Number.NEGATIVE_INFINITY;
	return {
		ping() {
			const t = now();
			if (t - last >= every) {
				last = t;
				fn();
			}
		},
		/** The next ping calls `fn` again (after a send, or the field emptied). */
		reset() {
			last = Number.NEGATIVE_INFINITY;
		},
	};
}

/** Human size: `820 B`, `12 kB`, `3.4 MB`. */
export function formatBytes(n: number): string {
	if (n < 1024) return `${n} B`;
	if (n < 1024 * 1024) return `${Math.round(n / 1024)} kB`;
	return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export type FileRejection = { file: File; reason: "type" | "size" | "count" };

/** Splits `incoming` into what fits and what does not (type by `accept` tokens, size, remaining slots). */
export function filterFiles(
	incoming: readonly File[],
	{ accept, maxSize, room }: { accept?: string; maxSize?: number; room?: number }
): { ok: File[]; rejected: FileRejection[] } {
	const tokens = (accept ?? "")
		.split(",")
		.map((s) => s.trim().toLowerCase())
		.filter(Boolean);
	const typeOk = (f: File) =>
		tokens.length === 0 ||
		tokens.some((t) =>
			t.startsWith(".")
				? f.name.toLowerCase().endsWith(t)
				: t.endsWith("/*")
					? f.type.toLowerCase().startsWith(t.slice(0, -1))
					: f.type.toLowerCase() === t
		);
	const ok: File[] = [];
	const rejected: FileRejection[] = [];
	for (const file of incoming) {
		if (!typeOk(file)) rejected.push({ file, reason: "type" });
		else if (maxSize !== undefined && file.size > maxSize) rejected.push({ file, reason: "size" });
		else if (room !== undefined && ok.length >= room) rejected.push({ file, reason: "count" });
		else ok.push(file);
	}
	return { ok, rejected };
}
