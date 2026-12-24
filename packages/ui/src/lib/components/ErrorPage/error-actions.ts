import { getContext, type Snippet, setContext } from "svelte";

/** What a shared error action gets: the error when there is one, and the text the person was shown. */
export interface ErrorActionsContext {
	error: unknown;
	message: string;
}

const KEY = Symbol("ca-error-actions");

export const setErrorActions = (read: () => Snippet<[ErrorActionsContext]> | undefined) =>
	setContext(KEY, read);
export const getErrorActions = () =>
	getContext<(() => Snippet<[ErrorActionsContext]> | undefined) | undefined>(KEY);
