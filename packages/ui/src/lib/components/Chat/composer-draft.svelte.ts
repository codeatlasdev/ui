// ─── MessageComposer: the text kept per conversation (`draftKey`) ──────────────────────────────────
import { onDestroy, untrack } from "svelte";
import { readDraft, writeDraft } from "./composer.js";

export interface DraftState {
	key(): string | undefined;
	value(): string;
	setValue(v: string): void;
}

/** Saves the draft as the text changes and swaps it with the key. Call at component init. */
export function useComposerDraft(state: DraftState) {
	let saveTimer: ReturnType<typeof setTimeout> | undefined;
	let prevKey: string | undefined;
	let mounted = false;
	$effect(() => {
		const key = state.key();
		untrack(() => {
			clearTimeout(saveTimer);
			if (mounted && prevKey !== undefined && prevKey !== key) writeDraft(prevKey, state.value());
			if (key !== undefined && key !== prevKey) {
				const saved = readDraft(key);
				// First mount keeps what the app passed in; a key change swaps in that key's draft.
				if (mounted || state.value() === "") state.setValue(saved);
			}
			prevKey = key;
			mounted = true;
		});
	});
	$effect(() => {
		const text = state.value();
		const key = untrack(() => state.key());
		if (key === undefined) return;
		clearTimeout(saveTimer);
		saveTimer = setTimeout(() => writeDraft(key, text), 400);
	});
	onDestroy(() => {
		clearTimeout(saveTimer);
		const key = state.key();
		if (key !== undefined) writeDraft(key, state.value());
	});

	return { cancel: () => clearTimeout(saveTimer) };
}
