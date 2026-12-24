import type { Snippet } from "svelte";

/** `PageShell`'s header tools: filters, the view controls and the actions. */
export interface PageToolsProps {
	/**
	 * Filter controls, behind a Filters button on the header line that counts `activeFilters`: a popover, a bottom
	 * sheet below 900px. A Done button closes it, and Clear filters joins it while one is active with `onclearfilters`.
	 */
	filters?: Snippet;
	/** Clears every filter: the Clear filters button of the `filters` panel, shown while `activeFilters` has one. */
	onclearfilters?: () => void;
	/** The filters in force: one removable chip each, in a row under the header that exists only while one is set. */
	activeFilters?: { id: string; label: string; onremove: () => void }[];
	/** View controls (a segmented Board/List, display options) at the end of the header line. */
	view?: Snippet;
	/** Buttons beside the title. */
	actions?: Snippet;
	/**
	 * Most actions kept beside the primary one (one on a phone); the rest move into More. Unset: actions fold only
	 * when one is `data-priority="primary"` and only what does not fit.
	 */
	maxActions?: number;
	/** What `actions` become on a phone inside `AppShellLayout`: icon buttons in the shell's bar, two at most (or a More menu). Drawn in place of `actions` while there is such a bar. */
	barActions?: Snippet;
}
