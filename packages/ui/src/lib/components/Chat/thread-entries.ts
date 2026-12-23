import { foldText } from "../../utils/search.js";
import type { ChatThread } from "./chat.js";

export const THREAD_GROUPS = ["today", "yesterday", "earlier"] as const;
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
	const buckets: Record<ThreadGroup, ChatThread[]> = { today: [], yesterday: [], earlier: [] };
	for (const th of threads) {
		if (q && !foldText(th.title || untitled).includes(q)) continue;
		const at =
			th.updatedAt === undefined ? Number.NEGATIVE_INFINITY : dayStart(new Date(th.updatedAt));
		buckets[at >= today ? "today" : at >= today - 86_400_000 ? "yesterday" : "earlier"].push(th);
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
