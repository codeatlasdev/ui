// ─── Where a key on the progress bar goes ──────────────────────────────────────
import type { Chapter } from "./vtt.js";

/** Seconds `key` seeks to from `time`, or `undefined` for a key the bar leaves alone. `chapters` are sorted. */
export function scrubTarget(
	key: string,
	time: number,
	total: number,
	chapters: Chapter[],
	current: number
): number | undefined {
	if (key === "Home") return 0;
	if (key === "End") return total;
	if (key === "ArrowRight" || key === "ArrowUp") return time + 5;
	if (key === "ArrowLeft" || key === "ArrowDown") return time - 5;
	if (key !== "PageUp" && key !== "PageDown") return undefined;
	const up = key === "PageUp";
	if (!chapters.length) return time + (up ? 10 : -10);
	// Page Down more than 2 s into a chapter goes to its start, else to the one before.
	const back = time - (chapters[current]?.start ?? 0) > 2 ? current : current - 1;
	return chapters[up ? current + 1 : back]?.start ?? (up ? total : 0);
}
