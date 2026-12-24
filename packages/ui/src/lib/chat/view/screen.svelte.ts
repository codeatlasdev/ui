// Small behaviors of the chat screen. Call at component init.
import { tick, untrack } from "svelte";
import { reducedMotion } from "../../stores/reduced-motion.svelte.js";
import { cueFor, type SoundProp, soundBus } from "../../utils/sound-bus.js";
import { CONTEXT_TYPE, readContext } from "../ask.js";
import type { AgentChatController } from "../types.js";

/** The skeleton waits 150 ms: a quick load never flashes one. */
export function useSlow(loading: () => boolean) {
	let slow = $state(false);
	const busy = $derived(loading());
	$effect(() => {
		if (!busy) return;
		const timer = setTimeout(() => (slow = true), 150);
		return () => {
			clearTimeout(timer);
			slow = false;
		};
	});
	return {
		get current() {
			return slow;
		},
	};
}

/** A cue when an answer arrives, only with `sound`. */
export function useAnswerSound(
	chat: () => AgentChatController,
	sound: () => SoundProp | undefined
) {
	let before = "ready";
	$effect(() => {
		const status = chat().status;
		untrack(() => {
			const answered = status === "ready" && (before === "streaming" || before === "submitted");
			before = status;
			const cue = answered && cueFor(sound(), "success");
			if (cue) soundBus.emit(cue);
		});
	});
}

/** The first message moves the composer from the middle of an empty screen to its place. */
export async function glide(node: HTMLElement | null | undefined) {
	if (!node?.animate || reducedMotion.value) return;
	const from = node.getBoundingClientRect().top;
	await tick();
	const by = from - node.getBoundingClientRect().top;
	if (by)
		node.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], {
			duration: 220,
			easing: "ease-out",
		});
}

/** Files and context items dropped anywhere on the chat (the composer takes its own). */
export function dropTarget(
	chat: () => AgentChatController,
	add: (files: File[]) => void
): { ondragover(e: DragEvent): void; ondrop(e: DragEvent): void } {
	const takes = (e: DragEvent) => {
		const types = e.dataTransfer?.types ?? [];
		return (
			types.includes(CONTEXT_TYPE) || (!!chat().options.attachments && types.includes("Files"))
		);
	};
	return {
		ondragover(e) {
			if (takes(e)) e.preventDefault();
		},
		ondrop(e) {
			if (e.defaultPrevented || !takes(e)) return;
			e.preventDefault();
			const item = readContext(e.dataTransfer?.getData(CONTEXT_TYPE) ?? "");
			if (item) chat().attach(item);
			else add([...(e.dataTransfer?.files ?? [])]);
		},
	};
}
