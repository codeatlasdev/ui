// ─── createStepForm: state of a one-question-per-screen form (#1119) ──────────
// Steps, answers, the review, validation and the draft. No markup: `StepWizard` draws it, and an app with its own
// screens can drive the same state.

import { stepWizard } from "../i18n/groups/stepWizard.js";
import { useMessages } from "../i18n/state.svelte.js";
import { isValidDateBR } from "./masks.js";
import { readDraft, removeDraft, writeDraft } from "./step-draft.js";
import { isEmptyAnswer, isValidTime, parseDecimalBR, type SearchSuggestion } from "./step-logic.js";
import { addedStep, emptyFor, resolveSteps, stepAt } from "./step-when.js";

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
	/** `text` (default), `number` (decimal, pt-BR), `choice` (needs `options`) or `custom` (the `fieldInput` snippet). */
	type?: "text" | "number" | "choice" | "custom";
	/** A line under the field: how to fill it. */
	hint?: string;
	options?: StepChoice[];
	placeholder?: string;
	/** The value the field starts with in a new item. */
	default?: string;
	/** An optional field may stay empty. Default `true`: required. */
	required?: boolean;
	/** May stay empty, and says "(optional)" after the label. */
	optional?: boolean;
	/** How this field reads in the summary (`""` leaves it out). Default: the value, or the label of the chosen option. */
	summary?: (value: string, item: StepListItem) => string;
}

/** One item of a `list` step: a value per field id, plus whatever `onadd` returned (a server id). */
export type StepListItem = Record<string, string>;

/**
 * What the app does with an item, before the list changes. May return a promise: the fields lock until it settles.
 * A rejection shows the error's message and keeps what was typed; `false` refuses without a message.
 */
export interface StepListHooks {
	/** Return an item to store it instead (with the id the server gave it). */
	onadd?: (item: StepListItem) => unknown;
	/** As `onadd`, for a changed item. */
	onupdate?: (item: StepListItem, previous: StepListItem) => unknown;
	onremove?: (item: StepListItem) => unknown;
}

export interface StepDef extends StepListHooks {
	/** Key of the answer in `values`. */
	id: string;
	/** The question, shown large. */
	label: string;
	/** A line of plain language under the question. */
	hint?: string;
	kind: StepKind;
	/** Default `true`. An optional step may be left empty. */
	required?: boolean;
	/** May be left empty, and the question says "(optional)". */
	optional?: boolean;
	/**
	 * The step exists only while this is true. Hidden, it is skipped, not counted, not reviewed, not checked and
	 * sent empty; its answer is kept in `values` and comes back with the step.
	 */
	when?: (values: Record<string, unknown>) => boolean;
	placeholder?: string;
	/** `choice`: the options. */
	options?: readonly StepChoice[];
	/** `search`: the suggestions for a text. Receives an abort signal: a replaced query is aborted. */
	search?: (query: string, context: { signal: AbortSignal }) => Promise<SearchSuggestion[]>;
	/** `list`: the fields of one item, or a function of the answers so far and of the item being typed. */
	fields?:
		| readonly StepListField[]
		| ((values: Record<string, unknown>, draft: StepListItem) => readonly StepListField[]);
	/** `list`: the fewest items. Default 1. */
	min?: number;
	/** The message to show for a bad answer, or `undefined`. Runs after the built-in checks, only for a non-empty answer. */
	validate?: (value: unknown, values: Record<string, unknown>) => string | undefined;
	/** How the answer reads in the chips and in the review. */
	display?: (value: unknown) => string;
	/**
	 * Runs when Continue leaves this step with a good answer: a server check, creating the record the next steps
	 * write to. May return a promise: Continue waits. A rejection shows its message on the step; `false` stays.
	 */
	onleave?: (values: Record<string, unknown>) => unknown;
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

/** What `StepForm` writes to the answers. */
export type ValueUpdate = unknown | ((previous: unknown) => unknown);

export class StepForm {
	readonly #all: readonly StepDef[];
	/** The answers by step id. */
	values = $state<Record<string, unknown>>({});
	readonly #shown = $derived.by(() => resolveSteps(this.#all, this.values));
	/** Id of the step on screen (while `isReviewing` is false); empty for the first. */
	#at = $state("");
	isReviewing = $state(false);
	/** Why the person cannot go on: shown under the field, with `aria-invalid` on it. */
	error = $state<StepError | null>(null);
	/** A failed send: the message to show on the review. */
	submitError = $state("");
	submitting = $state(false);
	/** A step's `onleave` is running: nothing moves. */
	leaving = $state(false);

	readonly #initial: Record<string, unknown>;
	readonly #persist: StepPersist | undefined;
	readonly #onsubmit: StepFormOptions["onsubmit"];
	readonly #t = useMessages(stepWizard);
	/** Where Continue goes after a step opened from a chip or the review (`to: null`), and the steps there were then. */
	#returnTo: { to: StepDef | null; seen: readonly StepDef[] } | null = null;

	constructor(options: StepFormOptions) {
		this.#all = options.steps;
		this.#persist = options.persist;
		this.#onsubmit = options.onsubmit;
		const initial: Record<string, unknown> = {};
		for (const s of this.#all) {
			const given = options.initialValues?.[s.id];
			initial[s.id] = given !== undefined ? given : emptyFor(s);
		}
		this.#initial = structuredClone(initial);
		this.values = structuredClone(initial);
		this.#restore();
	}

	/** The steps shown: those without `when`, and those whose `when` is true now. */
	get steps(): readonly StepDef[] {
		return this.#shown.steps;
	}

	/** The answers that count, as they are sent: the answer of a hidden step reads as empty. */
	get answers(): Record<string, unknown> {
		return this.#shown.answers;
	}

	get current(): StepDef | undefined {
		return stepAt(this.#all, this.steps, this.#at);
	}

	/** Position of the current step in `steps`. */
	get index(): number {
		const step = this.current;
		return step ? this.steps.indexOf(step) : 0;
	}

	set index(index: number) {
		this.#at = this.steps[index]?.id ?? this.#at;
	}

	/** The message that belongs on the current step, if any. */
	get stepError(): string | undefined {
		return this.error && this.error.stepId === this.current?.id ? this.error.message : undefined;
	}

	// ── Draft ───────────────────────────────────────────────────────────────
	#restore() {
		const draft = this.#persist && readDraft(this.#persist, this.#all);
		if (!draft) return;
		for (const [id, value] of draft.values) this.values[id] = value;
		if (draft.step === null) this.isReviewing = true;
		else this.#at = draft.step;
	}

	#save() {
		if (!this.#persist) return;
		const step = this.isReviewing ? null : (this.current?.id ?? null);
		writeDraft(this.#persist, step, $state.snapshot(this.values));
	}

	/** Forgets the saved draft (it is also dropped after a successful send). */
	clearDraft() {
		if (this.#persist) removeDraft(this.#persist);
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
		const value = this.answers[step.id];
		if (step.kind === "list") {
			const min = step.min ?? (step.required === false || step.optional ? 0 : 1);
			const count = Array.isArray(value) ? value.length : 0;
			return count < min ? m.addItems(min) : step.validate?.(value, this.answers);
		}
		if (isEmptyAnswer(value)) {
			if (step.required === false || step.optional) return undefined;
			return step.kind === "choice" || step.kind === "search" ? m.chooseOne : m.required;
		}
		if (step.kind === "date" && !isValidDateBR(String(value))) return m.invalidDate;
		if (step.kind === "time" && !isValidTime(String(value))) return m.invalidTime;
		if (step.kind === "number" && Number.isNaN(parseDecimalBR(String(value))))
			return m.invalidNumber;
		return step.validate?.(value, this.answers);
	}

	// ── Moving ──────────────────────────────────────────────────────────────
	#show(step: StepDef | undefined) {
		this.#at = step?.id ?? "";
		this.#at = this.current?.id ?? "";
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
		if (this.submitting || this.leaving) return;
		if (this.isReviewing) return this.#submit();
		const step = this.current;
		if (!step) return;
		const message = this.check(step);
		if (message) {
			this.error = { stepId: step.id, message };
			return;
		}
		if (step.onleave) {
			this.leaving = true;
			this.error = null;
			try {
				if ((await step.onleave($state.snapshot(this.answers))) === false) return;
			} catch (e) {
				const why = e instanceof Error && e.message ? e.message : this.#t().stepWizard.sendFailed;
				this.error = { stepId: step.id, message: why };
				return;
			} finally {
				this.leaving = false;
			}
		}
		const back = this.#returnTo;
		const added = back && addedStep(this.#all, this.steps, { ...back, current: step });
		if (added) return this.#show(added);
		this.#returnTo = null;
		if (back?.to) this.#show(back.to);
		else if (back || this.index >= this.steps.length - 1) this.#toReview();
		else this.#show(this.steps[this.index + 1]);
	}

	#toReview() {
		this.isReviewing = true;
		this.error = null;
		this.#save();
	}

	async #submit() {
		for (const step of this.steps) {
			const message = this.check(step);
			if (!message) continue;
			this.#returnTo = { to: null, seen: this.steps };
			this.#show(step);
			this.error = { stepId: step.id, message };
			return;
		}
		this.submitting = true;
		this.submitError = "";
		try {
			await this.#onsubmit?.($state.snapshot(this.answers));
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
		if (this.submitting || this.leaving) return;
		this.#returnTo = null;
		if (this.isReviewing) this.#show(this.steps.at(-1));
		else if (this.index > 0) this.#show(this.steps[this.index - 1]);
	}

	/**
	 * Opens a step. From the review, Continue returns to the review; from a chip, to the step the person was on:
	 * no step is skipped and none is seen blank.
	 */
	goTo(index: number) {
		if (this.submitting || this.leaving || index < 0 || index >= this.steps.length) return;
		const to = this.isReviewing ? null : index < this.index ? this.current : undefined;
		this.#returnTo = to === undefined ? null : { to, seen: this.steps };
		this.#show(this.steps[index]);
	}

	/** Opens a step, or the review, as a fresh start of the flow (no return to anywhere). */
	jumpTo(target: number | "review") {
		this.#returnTo = null;
		if (target === "review") this.#toReview();
		else this.#show(this.steps[target]);
	}

	/** Back to the initial answers, the first step and no draft. */
	reset() {
		this.values = structuredClone(this.#initial);
		this.#at = "";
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
		// `values` has a key per step, hidden ones too.
		if (Object.hasOwn(form.values, id)) form.setValue(id, value);
	}
	const open = form.steps.findIndex((s) => form.check(s) !== undefined);
	form.jumpTo(open >= 0 ? open : "review");
}
