// How `StepWizard` reads an answer and masks what is typed into it.

import { maskDateBR } from "./masks.js";
import type { StepDef } from "./step-form.svelte.js";
import { maskTime } from "./step-logic.js";

/** The answer of a step as it reads in the chips and in the review. */
export function showAnswer(
	step: StepDef,
	value: unknown,
	m: { empty: string; items: (n: number) => string }
): string {
	if (value === null || value === undefined || (typeof value === "string" && value.trim() === ""))
		return m.empty;
	if (step.display) return step.display(value);
	if (step.kind === "choice")
		return step.options?.find((o) => o.value === value)?.label ?? String(value);
	if (Array.isArray(value)) return m.items(value.length);
	if (typeof value === "object") return String((value as { label?: unknown }).label ?? m.empty);
	return String(value);
}

/** The text of a one-line step after each keystroke. */
export function maskAnswer(step: StepDef, raw: string): string {
	if (step.kind === "date") return maskDateBR(raw);
	if (step.kind === "time") return maskTime(raw);
	if (step.kind === "number") return raw.replace(/[^\d.,-]/g, "");
	return raw;
}
