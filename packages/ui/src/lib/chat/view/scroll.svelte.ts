// The reader's place: the log follows the end only while they are there. Call at component init.
import { tick, untrack } from "svelte";
import type { AgentChatController } from "../types.js";
import { atEnd, keepLine } from "./log-position.js";

export function useReadingPlace(
	chat: () => AgentChatController,
	log: () => HTMLElement | undefined,
	content: () => HTMLElement | undefined
) {
	let following = $state(true);
	let unseen = $state(0);
	const places = new Map<string, number>();
	/** Where the last `toEnd` left the log: that scroll is not the reader's. */
	let own = -1;
	let shown: string | undefined;
	let count = 0;

	function toEnd() {
		const el = log();
		if (!el) return;
		el.scrollTop = el.scrollHeight - el.clientHeight;
		own = el.scrollTop;
		following = true;
		unseen = 0;
	}
	$effect(() => {
		const node = content();
		if (!node || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(() => following && untrack(toEnd));
		observer.observe(node);
		return () => observer.disconnect();
	});
	$effect(() => {
		const id = chat().threadId;
		const el = log();
		if (chat().loading || id === shown || !el) return;
		shown = id;
		void untrack(async () => {
			unseen = 0;
			await tick();
			const place = places.get(id);
			if (place === undefined) return toEnd();
			el.scrollTop = place;
			following = atEnd(el);
		});
	});
	$effect(() => {
		const next = chat().turns.length;
		untrack(() => {
			if (next > count && !following) unseen += next - count;
			count = next;
		});
	});

	return {
		get following() {
			return following;
		},
		get unseen() {
			return unseen;
		},
		toEnd,
		follow() {
			following = true;
			void tick().then(toEnd);
		},
		onscroll() {
			const el = log();
			if (!el) return;
			places.set(chat().threadId, el.scrollTop);
			if (Math.abs(el.scrollTop - own) < 1) return;
			if ((following = atEnd(el))) unseen = 0;
		},
		earlier() {
			following = false;
			return keepLine(log(), () => chat().loadEarlier());
		},
	};
}
