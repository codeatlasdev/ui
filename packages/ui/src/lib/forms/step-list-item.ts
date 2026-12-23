// The one item a `StepList` form holds: its blank, whether the person touched it, what is wrong with it, and where
// `StepWizard` keeps it while another step is on screen (#2322).

import type { StepListField, StepListItem } from "./step-form.svelte.js";
import { isEmptyAnswer, parseDecimalBR } from "./step-logic.js";

/** The item open in the form and not yet added or saved: `index` is the item being changed, `null` a new one. */
export interface StepListPending {
	item: Record<string, string>;
	index: number | null;
}

export const blankItem = (fields: readonly StepListField[]): Record<string, string> =>
	Object.fromEntries(fields.map((f) => [f.id, f.default ?? ""]));

/** The fields of the form: a list of them, or a function of the item being typed. */
export type StepListFields =
	| readonly StepListField[]
	| ((draft: Record<string, string>) => readonly StepListField[]);

export const fieldsFor = (
	fields: StepListFields,
	draft: Record<string, string>
): readonly StepListField[] => (typeof fields === "function" ? fields(draft) : fields);

/**
 * The draft as its fields now want it: a field that appeared gets its default, and a choice no longer offered is
 * cleared (an empty list of options usually means "loading", and clears nothing). Repeats until it holds still.
 */
export function settleDraft(
	fields: StepListFields,
	draft: Record<string, string>
): Record<string, string> {
	const next = { ...draft };
	for (let pass = 0; pass < 4; pass++) {
		let changed = false;
		for (const f of fieldsFor(fields, next)) {
			const value = next[f.id];
			const gone =
				f.type === "choice" &&
				value &&
				f.options?.length &&
				!f.options.some((o) => o.value === value);
			if (value !== undefined && !gone) continue;
			const start = f.default ?? "";
			if (value === start) continue;
			next[f.id] = start;
			changed = true;
		}
		if (!changed) break;
	}
	return next;
}

/**
 * The draft with one value written. A field that this answer took away also takes its value with it, so what
 * nobody sees is never sent. Keys that were never fields (a server id, `draftExtra`'s) stay.
 */
export function changeDraft(
	fields: StepListFields,
	draft: Record<string, string>,
	id: string,
	value: string
): Record<string, string> {
	const next = settleDraft(fields, { ...draft, [id]: value });
	const now = new Set(fieldsFor(fields, next).map((f) => f.id));
	for (const f of fieldsFor(fields, draft)) if (!now.has(f.id)) delete next[f.id];
	return next;
}

/** What a `fieldInput` snippet gets to build its own control for a `custom` field. */
export interface StepFieldContext {
	value: string;
	set: (value: string) => void;
	/** The item being typed. */
	draft: StepListItem;
	/** Put on the control: it names the field, links the hint and marks it invalid. */
	attrs: {
		id: string;
		"aria-labelledby": string;
		"aria-describedby": string | undefined;
		"aria-invalid": "true" | undefined;
	};
}

/** The open item, or `null` when it holds only what it started with: the defaults, or the item being changed. */
export function openItem(
	draft: Record<string, string>,
	index: number | null,
	items: readonly Record<string, string>[],
	fields: readonly StepListField[]
): StepListPending | null {
	const base = index === null ? undefined : items[index];
	const touched = fields.some((f) => {
		const start = base ? (base[f.id] ?? "") : (f.default ?? "");
		return (draft[f.id] ?? start).trim() !== start.trim();
	});
	return touched ? { item: { ...draft }, index } : null;
}

/** The first field that is not right, with its message, or `null`. */
export function verifyItem(
	draft: Record<string, string>,
	fields: readonly StepListField[],
	m: { required: string; invalidNumber: string }
): { id: string; message: string } | null {
	for (const f of fields) {
		const v = draft[f.id] ?? "";
		if (isEmptyAnswer(v)) {
			if (f.required === false || f.optional) continue;
			return { id: f.id, message: `${f.label}: ${m.required}` };
		}
		if (f.type === "number" && Number.isNaN(parseDecimalBR(v))) {
			return { id: f.id, message: `${f.label}: ${m.invalidNumber}` };
		}
	}
	return null;
}

/** An added item as one line of the summary. */
export function summarizeItem(
	item: Record<string, string>,
	fields: readonly StepListField[]
): string {
	return fields
		.map((f) => {
			const v = item[f.id] ?? "";
			if (isEmptyAnswer(v)) return "";
			if (f.summary) return f.summary(v, item);
			return f.type === "choice" ? (f.options?.find((o) => o.value === v)?.label ?? v) : v;
		})
		.filter(Boolean)
		.join(" · ");
}

const held = new WeakMap<object, Map<string, StepListPending | null>>();

/** Open items by step id, for one set of answers: `form.reset()` replaces the answers and so drops them. */
export function heldItems(values: object): Map<string, StepListPending | null> {
	let map = held.get(values);
	if (!map) held.set(values, (map = new Map()));
	return map;
}
