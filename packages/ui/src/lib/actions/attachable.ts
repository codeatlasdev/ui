import { untrack } from "svelte";
import type { ActionReturn } from "svelte/action";
import type { Attachment } from "svelte/attachments";

type Options<P> = undefined extends P ? [options?: P] : [options: P];

/**
 * Behavior for a plain element: `{@attach name(options)}` on an element or a component. When a state that
 * `options` reads changes, it is detached and attached again. `use:name={options}` still works on elements.
 */
export interface Attachable<
	E extends Element,
	P = undefined,
	On extends Record<string, any> = Record<never, any>,
> {
	(node: E, ...options: Options<P>): void | ActionReturn<P, On>;
	(...options: Options<P>): Attachment<E>;
}

/**
 * Gives an action both spellings: called with a node it is the action `use:` runs, called with options it
 * returns an attachment. The action runs untracked, so state it reads on its own never attaches it again.
 * @example `const tip = attachable<HTMLElement, string>((node, text) => { node.title = text; })`
 */
export function attachable<
	E extends Element,
	P = undefined,
	On extends Record<string, any> = Record<never, any>,
>(action: (node: E, options: P) => void | ActionReturn<P, On>): Attachable<E, P, On> {
	return ((first: E | P, options: P) => {
		if ((first as Node | undefined)?.nodeType) return action(first as E, options);
		return (node: E) => untrack(() => action(node, first as P))?.destroy;
	}) as Attachable<E, P, On>;
}
