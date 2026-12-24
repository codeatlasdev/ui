// Where the reader is in the log, by the turn at the top rather than by pixels.
import { tick } from "svelte";

export interface Place {
	key: string;
	offset: number;
	/** Turns there were: what came after opens first. */
	seen: number;
}

export const atEnd = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight < 32;

const rows = (log: HTMLElement) => [...log.querySelectorAll<HTMLElement>("[data-ca-find-key]")];
const keyOf = (row: HTMLElement) => row.getAttribute("data-ca-find-key") ?? "";

/** The first row that reaches below the top of the log. Binary search: a long log scrolls freely. */
export function placeOf(log: HTMLElement): Place | undefined {
	const all = rows(log);
	const top = log.getBoundingClientRect().top;
	let low = 0;
	let high = all.length - 1;
	while (low < high) {
		const middle = (low + high) >> 1;
		if ((all[middle] as HTMLElement).getBoundingClientRect().bottom > top) high = middle;
		else low = middle + 1;
	}
	const row = all[low];
	if (!row) return;
	return { key: keyOf(row), offset: row.getBoundingClientRect().top - top, seen: all.length };
}

export function goTo(log: HTMLElement, place: Place): boolean {
	const all = rows(log);
	const unseen = all.length > place.seen ? all[place.seen] : undefined;
	const row = unseen ?? all.find((r) => keyOf(r) === place.key);
	if (!row) return false;
	const offset = unseen ? 0 : place.offset;
	log.scrollTop += row.getBoundingClientRect().top - log.getBoundingClientRect().top - offset;
	return true;
}

/** The newest answer, when the reader is past its first line. */
export function answerStart(log: HTMLElement): HTMLElement | undefined {
	const answer = rows(log).at(-1)?.querySelector<HTMLElement>(".ca-turn__answer");
	if (!answer) return;
	return answer.getBoundingClientRect().top < log.getBoundingClientRect().top - 8
		? answer
		: undefined;
}

/** Keeps the same line in view while `load` adds content above it. */
export async function keepLine(el: HTMLElement | undefined, load: () => Promise<void>) {
	if (!el) return;
	const from = el.scrollHeight - el.scrollTop;
	await load();
	await tick();
	el.scrollTop = el.scrollHeight - from;
}

/** Calls back when a box changes: the content grows, or the log shrinks (keyboard, composer, text size). */
export function onResize(nodes: (HTMLElement | undefined)[], resized: () => void) {
	if (typeof ResizeObserver === "undefined") return;
	const observer = new ResizeObserver(resized);
	for (const node of nodes) if (node) observer.observe(node);
	return () => observer.disconnect();
}

/** The place of each thread, to come back to it. */
export function placeMemory() {
	const places = new Map<string, Place>();
	return {
		keep(id: string, log: HTMLElement) {
			const place = placeOf(log);
			if (place) places.set(id, place);
		},
		forget: (id: string) => void places.delete(id),
		restore(id: string, log: HTMLElement): boolean {
			const place = places.get(id);
			return !!place && goTo(log, place);
		},
	};
}
