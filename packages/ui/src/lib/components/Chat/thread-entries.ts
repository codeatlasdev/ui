import { foldText } from "../../utils/search.js";
import type { ChatThread } from "./chat.js";

export const THREAD_GROUPS = ["today", "yesterday", "week", "earlier"] as const;
export type ThreadGroup = (typeof THREAD_GROUPS)[number];

export type ThreadEntry =
	| { kind: "group"; key: string; group: ThreadGroup }
	| { kind: "thread"; key: string; thread: ChatThread };

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** The rows of the list: the threads whose title matches `query` (case and accents ignored), by day. */
export function threadEntries(
	threads: readonly ChatThread[],
	query: string,
	untitled: string
): ThreadEntry[] {
	const q = foldText(query.trim());
	const today = dayStart(new Date());
	const buckets: Record<ThreadGroup, ChatThread[]> = {
		today: [],
		yesterday: [],
		week: [],
		earlier: [],
	};
	for (const th of threads) {
		if (q && !foldText(th.title || untitled).includes(q)) continue;
		const at =
			th.updatedAt === undefined ? Number.NEGATIVE_INFINITY : dayStart(new Date(th.updatedAt));
		const day = 86_400_000;
		buckets[
			at >= today
				? "today"
				: at >= today - day
					? "yesterday"
					: at >= today - 6 * day
						? "week"
						: "earlier"
		].push(th);
	}
	return THREAD_GROUPS.flatMap((group): ThreadEntry[] =>
		buckets[group].length === 0
			? []
			: [
					{ kind: "group", key: `g:${group}`, group },
					...buckets[group].map((thread): ThreadEntry => ({
						kind: "thread",
						key: `t:${thread.id}`,
						thread,
					})),
				]
	);
}

/** Arrows, Home and End move between the rows. */
export function moveThreadFocus(e: KeyboardEvent, list: HTMLElement) {
	if ((e.target as HTMLElement).closest('input, [role="search"]')) return;
	const rowsEls = [
		...list.querySelectorAll<HTMLElement>(
			'.ca-conversation:not(:disabled):not([aria-disabled="true"])'
		),
	];
	const at = rowsEls.indexOf(document.activeElement as HTMLElement);
	if (at < 0) return;
	const next =
		e.key === "ArrowDown"
			? at + 1
			: e.key === "ArrowUp"
				? at - 1
				: e.key === "Home"
					? 0
					: e.key === "End"
						? rowsEls.length - 1
						: null;
	if (next === null) return;
	rowsEls[Math.max(0, Math.min(rowsEls.length - 1, next))]?.focus();
	e.preventDefault();
}
