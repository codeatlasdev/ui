// ─── Pure rules of the one-question-per-screen form (#1119) ───────────────────
// Every key, Enter and validation decision lives here, as functions of plain data, so the components only
// render and the rules are tested without a browser.

import { foldText, searchItems } from "../utils/search.js";

/** What a key press means in a choice list. */
export interface ChoiceKeyInput {
	key: string;
	ctrl?: boolean;
	meta?: boolean;
	alt?: boolean;
	/** Index of the highlighted option among the visible ones, `-1` for none. */
	highlighted: number;
	/** One flag per visible option: `false` for an unavailable one, which is never highlighted or picked. */
	enabled: readonly boolean[];
	/** The filter text typed so far. */
	filter: string;
	/** The list has a filter field (more options than fit a page). */
	filterable: boolean;
}

export type ChoiceKeyAction =
	| { kind: "highlight"; index: number }
	/** Choose the option at `index` (visible position) and go on. */
	| { kind: "pick"; index: number }
	| { kind: "filter"; text: string }
	| { kind: "none" };

const NONE = { kind: "none" } as const;

function step(enabled: readonly boolean[], from: number, dir: 1 | -1): number {
	const n = enabled.length;
	for (let k = 1; k <= n; k++) {
		const i = (((from + dir * k) % n) + n) % n;
		if (enabled[i]) return i;
	}
	return -1;
}

/**
 * The one decision for a key in a choice list: ↑↓ move with wrap, Home/End, Enter picks the highlighted option,
 * 1-9 pick that position while the filter is empty (otherwise the digit is filter text), a letter filters when
 * there is a filter field, Backspace trims the filter and Escape clears it. Backspace and Escape never leave
 * the step (WCAG 3.2.1): with an empty filter they do nothing.
 */
export function choiceKeyAction(input: ChoiceKeyInput): ChoiceKeyAction {
	const { key, enabled, highlighted, filter, filterable } = input;
	if (input.ctrl || input.meta || input.alt) return NONE;
	const move = (index: number): ChoiceKeyAction =>
		index < 0 ? NONE : { kind: "highlight", index };
	switch (key) {
		case "ArrowDown":
			return move(step(enabled, highlighted < 0 ? -1 : highlighted, 1));
		case "ArrowUp":
			return move(step(enabled, Math.max(highlighted, 0), -1));
		case "Home":
			return move(enabled.indexOf(true));
		case "End":
			return move(enabled.lastIndexOf(true));
		case "Enter":
			return enabled[highlighted] ? { kind: "pick", index: highlighted } : NONE;
		case "Backspace":
			return filterable && filter !== "" ? { kind: "filter", text: filter.slice(0, -1) } : NONE;
		case "Escape":
			return filterable && filter !== "" ? { kind: "filter", text: "" } : NONE;
	}
	if (key.length !== 1) return NONE;
	if (/^[1-9]$/.test(key) && filter === "") {
		const index = Number(key) - 1;
		return enabled[index] ? { kind: "pick", index } : NONE;
	}
	return filterable ? { kind: "filter", text: filter + key } : NONE;
}

/** A suggestion a search step can offer. */
export interface SearchSuggestion {
	value: string;
	label: string;
	/** A document number (CPF/CNPJ) the suggestion is found by, in any formatting. */
	digits?: string;
}

export interface SearchEnterInput {
	query: string;
	/** Index of the suggestion the person highlighted, `-1` for none. */
	highlighted: number;
	suggestions: readonly SearchSuggestion[];
	/** The query `suggestions` is the answer to. */
	answeredFor: string;
	/** A request is in flight. */
	loading: boolean;
}

export type SearchEnterAction =
	| { kind: "wait" }
	| { kind: "use"; index: number }
	/** The text typed becomes a new entry. */
	| { kind: "create"; text: string }
	| { kind: "none" };

const squash = (s: string) => foldText(s).replace(/\s+/g, " ").trim();
const onlyDigits = (s: string) => s.replace(/\D/g, "");

/**
 * What Enter does in a search step, without guessing: it uses a suggestion only when the person highlighted it
 * or typed its exact name (accent, case and spacing ignored; a document by its digits); otherwise the text
 * typed becomes a new entry. While a request is pending, or when the suggestions answer an older query, it
 * waits: an old answer is never used.
 */
export function searchEnterAction(input: SearchEnterInput): SearchEnterAction {
	const { query, highlighted, suggestions } = input;
	const text = query.trim();
	if (text === "") return NONE;
	if (input.loading || input.answeredFor !== query) return { kind: "wait" };
	if (highlighted >= 0 && highlighted < suggestions.length)
		return { kind: "use", index: highlighted };
	const name = squash(query);
	const doc = onlyDigits(query);
	const exact = suggestions.findIndex(
		(s) =>
			squash(s.label) === name ||
			(doc.length >= 11 && s.digits !== undefined && onlyDigits(s.digits) === doc)
	);
	return exact >= 0 ? { kind: "use", index: exact } : { kind: "create", text };
}

/** The options whose label matches `query` ignoring accents and case, best match first; all of them for an empty query. */
export function filterOptions<T extends { label: string }>(
	options: readonly T[],
	query: string
): T[] {
	return searchItems(options, query, { keys: ["label"] });
}

/** `null`, `undefined`, blank text and an empty list are empty; a number, `0`, `false` and an object are answers. */
export function isEmptyAnswer(value: unknown): boolean {
	if (value === null || value === undefined) return true;
	if (typeof value === "string") return value.trim() === "";
	return Array.isArray(value) && value.length === 0;
}

/** A number written the pt-BR way: `1,5`, `1.234,56`, `-3`. `NaN` when it is not one. */
export function parseDecimalBR(text: string): number {
	const t = text.trim();
	if (!/^-?\d{1,3}(\.\d{3})*(,\d+)?$/.test(t) && !/^-?\d+(,\d+)?$/.test(t)) return Number.NaN;
	return Number(t.replace(/\./g, "").replace(",", "."));
}

/** `HH:MM` from digits, as typed. */
export function maskTime(raw: string): string {
	const d = raw.replace(/\D/g, "").slice(0, 4);
	return d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
}

/** A complete `HH:MM` on a 24-hour clock. */
export function isValidTime(text: string): boolean {
	const m = /^(\d{2}):(\d{2})$/.exec(text.trim());
	return m !== null && Number(m[1]) < 24 && Number(m[2]) < 60;
}
