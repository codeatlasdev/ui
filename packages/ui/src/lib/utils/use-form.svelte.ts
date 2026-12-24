import { tick } from "svelte";
import { focusInvalid } from "./focus-invalid.js";
import { runSchema, type ValidationSchema } from "./form-schema.js";

export type { ValidationSchema };

export interface FieldState {
	value: string;
	error: string | undefined;
	touched: boolean;
}

export interface FieldArrayState<T> {
	items: T[];
	add(item: T): void;
	remove(index: number): void;
	/** Move the item at `from` to position `to`. Out-of-range indexes are ignored. */
	move(from: number, to: number): void;
}

export interface FormState<
	K extends string,
	A extends Record<string, unknown> = Record<never, never>,
> {
	fields: Record<K, FieldState>;
	/** Repeatable row groups declared via `options.arrays`. */
	arrays: { [N in keyof A]: FieldArrayState<A[N]> };
	dirty: boolean;
	valid: boolean;
	submitting: boolean;
	/** Mark a field as touched and run validation. */
	touch(field: K): void;
	/** Set field value and re-validate if touched. */
	set(field: K, value: string): void;
	/** Run full validation; returns true if all fields pass. */
	validate(): boolean;
	/**
	 * Show the errors an API answered with, then focus the first invalid control inside `root` (default: the
	 * document). Keys that are no field are ignored. Editing a field clears its error; `validate()` forgets
	 * them all, so the next submit asks the server again. Enable the fields first: a disabled one takes no focus.
	 *
	 * ```ts
	 * const res = await save(data);
	 * form.submitting = false;
	 * if (!res.ok) form.setErrors({ email: "This email is already in use." }, formElement);
	 * ```
	 */
	setErrors(errors: Partial<Record<K, string>>, root?: ParentNode): void;
	/** Reset to initial values and clear all errors/touched state. */
	reset(): void;
}

/** Reactive form state: per-field value, error and touched flag, optional field arrays, and validation through a Zod- or Valibot-style `schema`. Returns `FormState`. */
export function useForm<K extends string, A extends Record<string, unknown> = Record<never, never>>(
	initialValues: Record<K, string>,
	options?: {
		schema?: ValidationSchema<K>;
		/** Initial rows per field array, e.g. `{ phones: [{ number: "" }] }`. */
		arrays?: { [N in keyof A]: A[N][] };
	}
): FormState<K, A> {
	type Fields = Record<K, FieldState>;

	function makeFields(): Fields {
		return Object.fromEntries(
			(Object.keys(initialValues) as K[]).map((k) => [
				k,
				{ value: initialValues[k], error: undefined, touched: false } satisfies FieldState,
			])
		) as Fields;
	}

	function makeArray(initial: unknown[]): FieldArrayState<unknown> {
		const items = $state<unknown[]>([...initial]);
		return {
			get items() {
				return items;
			},
			add(item) {
				items.push(item);
			},
			remove(index) {
				if (index >= 0 && index < items.length) items.splice(index, 1);
			},
			move(from, to) {
				if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return;
				items.splice(to, 0, items.splice(from, 1)[0]);
			},
		};
	}

	function makeArrays() {
		return Object.fromEntries(
			Object.entries((options?.arrays ?? {}) as Record<string, unknown[]>).map(([n, v]) => [
				n,
				makeArray(v),
			])
		) as FormState<K, A>["arrays"];
	}

	let fields = $state<Fields>(makeFields());
	let arrays = makeArrays();
	let submitting = $state(false);
	// What the server said, kept apart so that leaving the field (`touch`) does not wipe it.
	let answered: Partial<Record<K, string>> = {};

	function getErrors(): Partial<Record<K, string>> {
		if (!options?.schema) return {};
		const data = Object.fromEntries(
			(Object.keys(fields) as K[]).map((k) => [k, fields[k].value])
		) as Record<K, string>;
		return runSchema(options.schema, data);
	}

	const form: FormState<K, A> = {
		get fields() {
			return fields;
		},
		get arrays() {
			return arrays;
		},
		get dirty() {
			return (Object.keys(fields) as K[]).some((k) => fields[k].value !== initialValues[k]);
		},
		get valid() {
			const errs = getErrors();
			return (Object.keys(fields) as K[]).every((k) => !errs[k]);
		},
		get submitting() {
			return submitting;
		},
		set submitting(v) {
			submitting = v;
		},

		touch(field: K) {
			const errs = getErrors();
			fields[field].touched = true;
			fields[field].error = answered[field] ?? errs[field];
		},
		set(field: K, value: string) {
			fields[field].value = value;
			delete answered[field];
			if (fields[field].touched) {
				const errs = getErrors();
				fields[field].error = errs[field];
			}
		},
		validate(): boolean {
			const errs = getErrors();
			answered = {};
			for (const k of Object.keys(fields) as K[]) {
				fields[k].touched = true;
				fields[k].error = errs[k];
			}
			return (Object.values(errs) as (string | undefined)[]).every((e) => !e);
		},
		setErrors(errors, root) {
			const named = (Object.keys(errors) as K[]).filter((k) => fields[k] && errors[k]);
			for (const k of named) {
				answered[k] = errors[k];
				fields[k].touched = true;
				fields[k].error = errors[k];
			}
			if (named.length) void tick().then(() => focusInvalid(root));
		},
		reset() {
			answered = {};
			fields = makeFields();
			arrays = makeArrays();
			submitting = false;
		},
	};

	return form;
}
