// The state `useForm` returns (split from use-form.svelte.ts).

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
	/**
	 * The message of an issue that belongs to no field (a refinement without a `path`, or a key the form has no
	 * field for). Set by `validate()`, then kept current as fields change. Show it above the submit button.
	 */
	error: string | undefined;
	submitting: boolean;
	/** Mark a field as touched and run validation. */
	touch(field: K): void;
	/** Set field value and re-validate every touched field. */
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
