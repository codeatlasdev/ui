/** What `pageGate` reads of a list that loads pages. */
export interface PageSource {
	/** The key at the end that pages: it changes when a page arrives. */
	edge: unknown;
	hasMore: boolean;
	loadingMore: boolean;
	loadError?: unknown;
	onloadmore?: () => unknown;
}
