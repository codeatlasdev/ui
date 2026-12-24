import { tick } from "svelte";

export const atEnd = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight < 32;

/** Keeps the same line in view while `load` adds content above it. */
export async function keepLine(el: HTMLElement | undefined, load: () => Promise<void>) {
	if (!el) return;
	const from = el.scrollHeight - el.scrollTop;
	await load();
	await tick();
	el.scrollTop = el.scrollHeight - from;
}
