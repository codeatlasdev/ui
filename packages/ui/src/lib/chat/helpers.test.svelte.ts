// Shared by the chat tests.
import { expect } from "bun:test";
import { tick } from "svelte";
import { stateField } from "./state-field.svelte.js";
import type { AgentChatController } from "./types.js";

export function attachInRoot(chat: AgentChatController, field: HTMLTextAreaElement) {
	return $effect.root(() => {
		$effect(() => stateField(chat, "draft")(field));
	});
}

export async function until(check: () => unknown) {
	// Zero-delay turns until it holds: a part loaded on first use takes longer than any count of them.
	const deadline = Date.now() + 4000;
	while (!check() && Date.now() < deadline) await new Promise((r) => setTimeout(r, 0));
	await tick();
	expect(check()).toBeTruthy();
}

/** Runs `fn` as an app's `$effect`; returns the stop. */
export const inEffect = (fn: () => void) =>
	$effect.root(() => {
		$effect(fn);
	});
