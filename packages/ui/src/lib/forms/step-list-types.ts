// The types of a `list` step (and `StepChoice`, which its `choice` fields share). Re-exported by `step-form.svelte.ts`.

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
