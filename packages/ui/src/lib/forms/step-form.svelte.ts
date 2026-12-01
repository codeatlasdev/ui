// ─── createStepForm: state of a one-question-per-screen form (#1119) ──────────
// Steps, answers, the review, validation and the draft. No markup: `StepWizard` draws it, and an app with its own
// screens can drive the same state.

import { stepWizard } from "../i18n/groups/stepWizard.js";
import { useMessages } from "../i18n/state.svelte.js";
import { storageGet, storageRemove, storageSet } from "../utils/local-storage.js";
import { isValidDateBR } from "./masks.js";
import { isEmptyAnswer, isValidTime, parseDecimalBR, type SearchSuggestion } from "./step-logic.js";

export type StepKind =
	| "text"
	| "textarea"
	| "number"
	| "date"
	| "time"
	| "choice"
	| "search"
	| "list"
	| "custom";

/** An option of a `choice` step. */
export interface StepChoice {
	value: string;
	label: string;
	/** A line under the label. */
	hint?: string;
	/** A small tag next to the label ("New", "2 left"). */
	badge?: string;
	/** Shown but never focused, highlighted or picked. */
	unavailable?: boolean;
}

/** A field of a `list` step's item form. */
export interface StepListField {
	id: string;
	label: string;
	/** `text` (default), `number` (decimal, pt-BR) or `choice` (needs `options`). */
	type?: "text" | "number" | "choice";
	options?: StepChoice[];
	placeholder?: string;
	/** The value the field starts with in a new item. */
	default?: string;
	/** An optional field may stay empty. Default `true`: required. */
	required?: boolean;
	/** How this field reads in the summary. Default: the value, or the label of the chosen option. */
	summary?: (value: string) => string;
}

export interface StepDef {
	/** Key of the answer in `values`. */
	id: string;
	/** The question, shown large. */
	label: string;
	/** A line of plain language under the question. */
	hint?: string;
	kind: StepKind;
	/** Default `true`. An optional step may be left empty. */
	required?: boolean;
	placeholder?: string;
	/** `choice`: the options. */
	options?: readonly StepChoice[];
	/** `search`: the suggestions for a text. Receives an abort signal: a replaced query is aborted. */
	search?: (query: string, context: { signal: AbortSignal }) => Promise<SearchSuggestion[]>;
	/** `list`: the fields of one item, or a function of the answers so far. */
	fields?:
		| readonly StepListField[]
		| ((values: Record<string, unknown>) => readonly StepListField[]);
	/** `list`: the fewest items. Default 1. */
	min?: number;
	/** The message to show for a bad answer, or `undefined`. Runs after the built-in checks, only for a non-empty answer. */
	validate?: (value: unknown, values: Record<string, unknown>) => string | undefined;
	/** How the answer reads in the chips and in the review. */
	display?: (value: unknown) => string;
}

export interface StepPersist {
	/** Name of the form's draft in `localStorage`. */
	key: string;
	/** Who the draft belongs to (the user id): another scope never sees it. */
	scope?: string;
	/** The draft is dropped after this many days. */
	ttlDays?: number;
}

export interface StepFormOptions {
	steps: readonly StepDef[];
	initialValues?: Record<string, unknown>;
	persist?: StepPersist;
	/** Called with the answers from the review. While it runs, `submitting` is true and `advance()` does nothing. */
	onsubmit?: (values: Record<string, unknown>) => void | Promise<void>;
}

export interface StepError {
	/** The step the message belongs to. */
	stepId: string;
	message: string;
}

const PREFIX = "ca-step-form";
const DAY = 86_400_000;
const draftKey = (p: StepPersist) =>
	`${PREFIX}:${encodeURIComponent(p.scope ?? "")}:${encodeURIComponent(p.key)}`;

interface Draft {
	v: 1;
	savedAt: number;
	/** Id of the step the person was on, or `null` for the review. */
	step: string | null;
	values: Record<string, unknown>;
}

/** A saved answer is reused only when it has the shape its step expects: a draft of an older version never breaks the form. */
function fits(step: StepDef, value: unknown): boolean {
	switch (step.kind) {
		case "list":
			return Array.isArray(value);
		case "search":
			return value === null || (typeof value === "object" && !Array.isArray(value));
		case "custom":
			return true;
		default:
			return typeof value === "string";
	}
}

/** The answer of a step nobody has touched. */
const emptyFor = (step: StepDef): unknown =>
	step.kind === "list" ? [] : step.kind === "search" ? null : "";

/**
 * Removes drafts from `localStorage`: those of `scope` (call it on sign-out with the user id), or every draft
 * when called without one. Other scopes keep theirs.
 */
export function clearDrafts(options: { scope?: string } = {}): void {
	const prefix =
		options.scope === undefined ? `${PREFIX}:` : `${PREFIX}:${encodeURIComponent(options.scope)}:`;
	try {
		const doomed: string[] = [];
		for (let i = 0; i < localStorage.length; i++) {
			const k = localStorage.key(i);
			if (k?.startsWith(prefix)) doomed.push(k);
		}
		for (const k of doomed) storageRemove(k);
	} catch {
		// Storage blocked: there is no draft to clear.
	}
}

/** What `StepForm` writes to the answers. */
export type ValueUpdate = unknown | ((previous: unknown) => unknown);

export class StepForm {
	readonly steps: readonly StepDef[];
	/** The answers by step id. */
	values = $state<Record<string, unknown>>({});
	/** The step on screen (while `isReviewing` is false). */
	index = $state(0);
	isReviewing = $state(false);
	/** Why the person cannot go on: shown under the field, with `aria-invalid` on it. */
	error = $state<StepError | null>(null);
	/** A failed send: the message to show on the review. */
	submitError = $state("");
	submitting = $state(false);

	readonly #initial: Record<string, unknown>;
	readonly #persist: StepPersist | undefined;
	readonly #onsubmit: StepFormOptions["onsubmit"];
	readonly #t = useMessages(stepWizard);
	/** Where Continue goes after the step opened from a chip or the review: back to the step the person left, or to the review. */
	#returnTo: number | "review" | null = null;

	constructor(options: StepFormOptions) {
		this.steps = options.steps;
		this.#persist = options.persist;
		this.#onsubmit = options.onsubmit;
		const initial: Record<string, unknown> = {};
		for (const s of this.steps) {
			const given = options.initialValues?.[s.id];
			initial[s.id] = given !== undefined ? given : emptyFor(s);
		}
		this.#initial = structuredClone(initial);
		this.values = structuredClone(initial);
		this.#restore();
	}

	get current(): StepDef | undefined {
		return this.steps[this.index];
	}

	/** The message that belongs on the current step, if any. */
	get stepError(): string | undefined {
		return this.error && this.error.stepId === this.current?.id ? this.error.message : undefined;
	}

	// ── Draft ───────────────────────────────────────────────────────────────
	#restore() {
		const p = this.#persist;
		if (!p) return;
		const key = draftKey(p);
		const draft = storageGet<Draft | null>(key, null);
		if (!draft || draft.v !== 1) return;
		if (p.ttlDays !== undefined && Date.now() - draft.savedAt >= p.ttlDays * DAY) {
			storageRemove(key);
			return;
		}
		for (const s of this.steps) {
			const saved = draft.values?.[s.id];
			if (saved !== undefined && fits(s, saved)) this.values[s.id] = saved;
		}
		if (draft.step === null) this.isReviewing = true;
		else
			this.index = Math.max(
				0,
				this.steps.findIndex((s) => s.id === draft.step)
			);
	}

	#save() {
		const p = this.#persist;
		if (!p) return;
		storageSet<Draft>(draftKey(p), {
			v: 1,
			savedAt: Date.now(),
			step: this.isReviewing ? null : (this.current?.id ?? null),
			values: $state.snapshot(this.values),
		});
	}

	/** Forgets the saved draft (it is also dropped after a successful send). */
	clearDraft() {
		if (this.#persist) storageRemove(draftKey(this.#persist));
	}

	// ── Answers ─────────────────────────────────────────────────────────────
	/** Sets an answer. Pass a function to compute it from the previous one: two calls in a row do not overwrite each other. */
	setValue(id: string, update: ValueUpdate) {
		const next =
			typeof update === "function" ? (update as (p: unknown) => unknown)(this.values[id]) : update;
		this.values[id] = next;
		if (this.error?.stepId === id) this.error = null;
		this.#save();
	}

	/** The message for a bad answer to `step`, or `undefined`. An empty answer is bad only when the step is required. */
	check(step: StepDef): string | undefined {
		const m = this.#t().stepWizard;
		const value = this.values[step.id];
		if (step.kind === "list") {
			const min = step.min ?? (step.required === false ? 0 : 1);
			const count = Array.isArray(value) ? value.length : 0;
			return count < min ? m.addItems(min) : step.validate?.(value, this.values);
		}
		if (isEmptyAnswer(value)) {
			if (step.required === false) return undefined;
			return step.kind === "choice" || step.kind === "search" ? m.chooseOne : m.required;
		}
		if (step.kind === "date" && !isValidDateBR(String(value))) return m.invalidDate;
		if (step.kind === "time" && !isValidTime(String(value))) return m.invalidTime;
		if (step.kind === "number" && Number.isNaN(parseDecimalBR(String(value))))
			return m.invalidNumber;
		return step.validate?.(value, this.values);
	}

	// ── Moving ──────────────────────────────────────────────────────────────
	#show(index: number) {
		this.index = index;
		this.isReviewing = false;
		this.error = null;
		this.#save();
	}

	/**
	 * Continue. On a step: checks the answer (the message says what is missing, it never blocks the button) and goes
	 * on, to the review after the last one, or back to where the person was if they came from a chip or the review.
	 * On the review: checks every step, jumps to the first one with a problem, or sends. Ignored while sending.
	 */
	async advance(): Promise<void> {
		if (this.submitting) return;
		if (this.isReviewing) return this.#submit();
		const step = this.current;
		if (!step) return;
		const message = this.check(step);
		if (message) {
			this.error = { stepId: step.id, message };
			return;
		}
		const back = this.#returnTo;
		this.#returnTo = null;
		if (back === "review") this.#toReview();
		else if (typeof back === "number") this.#show(back);
		else if (this.index >= this.steps.length - 1) this.#toReview();
		else this.#show(this.index + 1);
	}

	#toReview() {
		this.isReviewing = true;
		this.error = null;
		this.#save();
	}

	async #submit() {
		for (const [i, step] of this.steps.entries()) {
			const message = this.check(step);
			if (!message) continue;
			this.#returnTo = "review";
			this.#show(i);
			this.error = { stepId: step.id, message };
			return;
		}
		this.submitting = true;
		this.submitError = "";
		try {
			await this.#onsubmit?.($state.snapshot(this.values));
			this.clearDraft();
		} catch (e) {
			this.submitError =
				e instanceof Error && e.message ? e.message : this.#t().stepWizard.sendFailed;
		} finally {
			this.submitting = false;
		}
	}

	/** Back one step. From the review, to the last step. It never leaves the form. */
	back() {
		if (this.submitting) return;
		this.#returnTo = null;
		if (this.isReviewing) this.#show(this.steps.length - 1);
		else if (this.index > 0) this.#show(this.index - 1);
	}

	/**
	 * Opens a step. From the review, Continue returns to the review; from a chip, to the step the person was on:
	 * no step is skipped and none is seen blank.
	 */
	goTo(index: number) {
		if (this.submitting || index < 0 || index >= this.steps.length) return;
		this.#returnTo = this.isReviewing ? "review" : index < this.index ? this.index : null;
		this.#show(index);
	}

	/** Opens a step, or the review, as a fresh start of the flow (no return to anywhere). */
	jumpTo(target: number | "review") {
		this.#returnTo = null;
		if (target === "review") this.#toReview();
		else this.#show(target);
	}

	/** Back to the initial answers, the first step and no draft. */
	reset() {
		this.values = structuredClone(this.#initial);
		this.index = 0;
		this.isReviewing = false;
		this.error = null;
		this.submitError = "";
		this.#returnTo = null;
		this.clearDraft();
	}
}

/** A form of one question per screen; call it while a component initialises (it reads the language from context). */
export function createStepForm(options: StepFormOptions): StepForm {
	return new StepForm(options);
}

/**
 * Seeds the form from outside (an AI agent, a link): the answers given are set, stay editable, and the form opens
 * on the first step still missing an answer (or on the review when none is).
 */
export function prefillStepForm(form: StepForm, answers: Record<string, unknown>): void {
	for (const [id, value] of Object.entries(answers)) {
		if (form.steps.some((s) => s.id === id)) form.setValue(id, value);
	}
	const open = form.steps.findIndex((s) => form.check(s) !== undefined);
	form.jumpTo(open >= 0 ? open : "review");
}
