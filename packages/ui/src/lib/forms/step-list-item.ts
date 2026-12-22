// The one item a `StepList` form holds: its blank, whether the person touched it, what is wrong with it, and where
// `StepWizard` keeps it while another step is on screen (#2322).

import type { StepListField } from "./step-form.svelte.js";
import { isEmptyAnswer, parseDecimalBR } from "./step-logic.js";

/** The item open in the form and not yet added or saved: `index` is the item being changed, `null` a new one. */
export interface StepListPending {
	item: Record<string, string>;
	index: number | null;
}

export const blankItem = (fields: readonly StepListField[]): Record<string, string> =>
	Object.fromEntries(fields.map((f) => [f.id, f.default ?? ""]));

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
			if (f.required === false) continue;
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
			if (f.summary) return f.summary(v);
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
