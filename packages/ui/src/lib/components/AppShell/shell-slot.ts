/**
 * What the shell tells the snippets that sit in its bars (`brand`, `context`, `railTop`, `railBottom`): the same
 * snippet is drawn in the open sidebar, in the 52px rail and in the mobile header.
 */
export interface ShellSlot {
	/** The bar is the narrow rail: draw the mark only, no words. */
	collapsed: boolean;
}
