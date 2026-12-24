// Which steps are on screen: `StepDef.when` against the answers (#2365).

import type { StepDef } from "./step-form.svelte.js";

/** The answer of a step nobody has touched. */
export const emptyFor = (step: StepDef): unknown =>
	step.kind === "list" ? [] : step.kind === "search" ? null : "";

/** One answer per step: the one given, else the empty one of its kind. */
export function initialValues(steps: readonly StepDef[], given?: Record<string, unknown>) {
	const values: Record<string, unknown> = {};
	for (const s of steps) values[s.id] = given?.[s.id] !== undefined ? given[s.id] : emptyFor(s);
	return values;
}

/**
 * The steps shown, and the answers that count. A hidden step keeps its answer in `values`, but here (and so in
 * the next step's `when`, in `validate` and on send) it reads as empty. Without any `when`, both are the input.
 */
export function resolveSteps(all: readonly StepDef[], values: Record<string, unknown>) {
	if (!all.some((s) => s.when)) return { steps: all, answers: values };
	const answers = { ...values };
	const steps = all.filter((step) => {
		if (!step.when || step.when(answers)) return true;
		answers[step.id] = emptyFor(step);
		return false;
	});
	return { steps, answers };
}

/** The step named `id`; when it is hidden, the next one shown (or the last). An unknown id is the first. */
export function stepAt(
	all: readonly StepDef[],
	shown: readonly StepDef[],
	id: string
): StepDef | undefined {
	const from = all.findIndex((s) => s.id === id);
	return shown.find((s) => all.indexOf(s) >= from) ?? shown.at(-1);
}

/**
 * On the way back to `to` (`null`: the review): the first step after `current` that was not there when the
 * person left, so an answer that adds a question is followed by that question.
 */
export function addedStep(
	all: readonly StepDef[],
	shown: readonly StepDef[],
	{ current, to, seen }: { current: StepDef; to: StepDef | null; seen: readonly StepDef[] }
): StepDef | undefined {
	const end = to ? all.indexOf(to) : all.length;
	return shown.find((s) => {
		const at = all.indexOf(s);
		return at > all.indexOf(current) && at < end && !seen.includes(s);
	});
}
