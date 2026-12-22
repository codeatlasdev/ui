export interface ActivityStripItem {
	/** Names the column: "14h", "Mon". Spoken, shown in the caption and under a tick. */
	label: string;
	/** The value above the axis. */
	a: number;
	/** The value below the axis. Omit for a strip that only goes up. */
	b?: number;
	/** A goal for the value above the axis: a tick at its height, said with the column. */
	target?: number;
	/** It has not happened yet: a dashed slot instead of bars, said as such (not as zero). */
	future?: boolean;
}

/** An instant on the strip (the session dropped, "now"): a line on column `at`, spoken with that column. */
export interface ActivityStripMark {
	at: number;
	label: string;
}
