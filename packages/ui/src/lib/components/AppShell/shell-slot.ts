/**
 * What the shell tells the snippets that sit in its bars (`brand`, `context`, `railTop`, `railBottom`): the same
 * snippet is drawn in the open sidebar, in the 52px rail and in the mobile header.
 */
export interface ShellSlot {
	/** Little room (the 52px rail, or beside the page's title on a phone): draw the mark only, no words. */
	collapsed: boolean;
}
