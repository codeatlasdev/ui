import { tick } from "svelte";
import { focusInvalid } from "./focus-invalid.js";
import { runSchema, type ValidationSchema } from "./form-schema.js";
import type { FieldArrayState, FieldState, FormState } from "./use-form-types.js";

export type { FieldArrayState, FieldState, FormState, ValidationSchema };

/** Reactive form state: per-field value, error and touched flag, optional field arrays, and validation through a `schema`: a function, or a Zod or Valibot (any Standard Schema) object. Returns `FormState`. */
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
	let formError = $state<string | undefined>();

	function check() {
		if (!options?.schema) return { fields: {} as Partial<Record<K, string>>, form: undefined };
		const data: Record<string, unknown> = {};
		for (const [n, a] of Object.entries(arrays as Record<string, FieldArrayState<unknown>>))
			data[n] = a.items;
		for (const k of Object.keys(fields) as K[]) data[k] = fields[k].value;
		return runSchema(options.schema, data, fields);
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
			const { fields: errs, form: other } = check();
			return !other && (Object.keys(fields) as K[]).every((k) => !errs[k]);
		},
		get error() {
			return formError;
		},
		get submitting() {
			return submitting;
		},
		set submitting(v) {
			submitting = v;
		},

		touch(field: K) {
			const errs = check().fields;
			fields[field].touched = true;
			fields[field].error = answered[field] ?? errs[field];
		},
		set(field: K, value: string) {
			fields[field].value = value;
			delete answered[field];
			// Another field's error may depend on this value (#2848): one run for all the touched ones.
			const touched = (Object.keys(fields) as K[]).filter((k) => fields[k].touched);
			if (!touched.length && formError === undefined) return;
			const { fields: errs, form: other } = check();
			for (const k of touched) fields[k].error = answered[k] ?? errs[k];
			if (formError !== undefined) formError = other;
		},
		validate(): boolean {
			const { fields: errs, form: other } = check();
			answered = {};
			formError = other;
			for (const k of Object.keys(fields) as K[]) {
				fields[k].touched = true;
				fields[k].error = errs[k];
			}
			return !other && (Object.values(errs) as (string | undefined)[]).every((e) => !e);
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
			formError = undefined;
			fields = makeFields();
			arrays = makeArrays();
			submitting = false;
		},
	};

	return form;
}
