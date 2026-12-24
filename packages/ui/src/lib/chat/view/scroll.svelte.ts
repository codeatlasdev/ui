// The reader's place: the log follows the end only while they are there. Call at component init.
import { tick, untrack } from "svelte";
import type { AgentChatController } from "../types.js";
import { answerStart, atEnd, keepLine, onResize, placeMemory } from "./log-position.js";

export function useReadingPlace(
	chat: () => AgentChatController,
	log: () => HTMLElement | undefined,
	content: () => HTMLElement | undefined
) {
	let following = $state(true);
	let unseen = $state(0);
	let start = $state.raw<HTMLElement>();
	const places = placeMemory();
	let own = -1; // Where the log was last: only a move up from there is the reader leaving the end.
	let shown: string | undefined;
	let count = 0;

	function toEnd() {
		const el = log();
		if (!el) return;
		el.scrollTop = el.scrollHeight - el.clientHeight;
		own = el.scrollTop;
		following = true;
		unseen = 0;
		start = answerStart(el);
	}
	$effect(() => onResize([content(), log()], () => following && untrack(toEnd)));
	$effect(() => {
		const id = chat().threadId;
		const el = log();
		if (chat().loading || id === shown || !el) return;
		shown = id;
		void untrack(async () => {
			unseen = 0;
			await tick();
			if (!places.restore(id, el)) return toEnd();
			following = atEnd(el);
		});
	});
	$effect(() => {
		const next = chat().turns.length;
		untrack(() => (unseen += next > count && !following ? next - count : 0));
		count = next;
	});

	return {
		get following() {
			return following;
		},
		get unseen() {
			return unseen;
		},
		get pastStart() {
			return !!start;
		},
		toEnd,
		toStart: () => ((following = false), start?.scrollIntoView({ block: "start" })),
		follow: () => ((following = true), void tick().then(toEnd)),
		onscroll() {
			const el = log();
			if (!el) return;
			start = answerStart(el);
			// Down but short of the end: content grew and a focused button pulled itself into view.
			const down = el.scrollTop > own - 1;
			own = el.scrollTop;
			if (following && down) return;
			if ((following = atEnd(el))) {
				unseen = 0;
				places.forget(chat().threadId);
				return;
			}
			places.keep(chat().threadId, el);
		},
		earlier: () => ((following = false), keepLine(log(), () => chat().loadEarlier())),
		above: (show: () => void) => ((following = false), keepLine(log(), async () => show())),
	};
}
