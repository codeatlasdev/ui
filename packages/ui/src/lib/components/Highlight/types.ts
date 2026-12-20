import type { Snippet } from "svelte";
import type { HTMLAttributes } from "svelte/elements";

/** What `Highlight` and `StrikeThrough` share: an inline mark element. Each adds its own `animated` prop. */
// single quotes and one line keep the manifest's `extends` text as it was (formatter off for the next statement)
// oxfmt-ignore
export interface MarkProps extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'> {
	class?: string;
	children?: Snippet;
}
