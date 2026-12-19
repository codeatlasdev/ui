/** How long "Saved" stays before the status goes back to idle. */
export const SAVED_MS = 2000;

/**
 * Persists a field's value. Resolve `true` (or nothing) when it is stored, `false` to refuse it (the new value
 * stays on screen, with an error and Try again); a throw counts as a refusal. Resolve `"cancel"` when the person
 * declined (a confirmation answered No): the field goes back to the last saved value, with no status and no
 * error. `signal` aborts when a newer save or an Esc supersedes this one.
 */
export type OnSave<T> = (
	value: T,
	signal: AbortSignal
) => Promise<boolean | "cancel" | void> | boolean | "cancel" | void;
