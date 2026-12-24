// The theme being edited, with its undo history, the Cmd/Ctrl+Z shortcuts and saving.
import { onMount, untrack } from "svelte";
import { directionOf, randomLook } from "./generate";
import { commit, createHistory, frameBatch, type History, redo, undo } from "./studio-history";
import { saveState, startState } from "./studio-persist";
import { bindHistoryKeys } from "./studio-shortcuts";
import { clone, FRESH_STATE, sanitizeState, type StudioState } from "./studio-state";

/** Call once, at the studio's init. */
export function createEditor() {
	// Hydration starts from the state the page is already wearing: the first client render is the
	// shared theme, never the default one followed by a swap in `onMount`.
	let hist = $state<History>(createHistory(startState() ?? clone(FRESH_STATE)));
	let ready = $state(false);
	const batch = frameBatch((p, key) => {
		hist = commit(hist, sanitizeState({ ...hist.present, ...p }), key);
	});

	/** The directions Surprise me has drawn, oldest first. */
	const drawn: string[] = [];

	/** Replace the whole theme as one undoable step (a look, a generated theme, a restored code). */
	function replace(next: StudioState) {
		batch.drop();
		hist = commit(hist, sanitizeState(next), `replace:${Math.random()}`);
	}
	function doUndo() {
		batch.flush();
		hist = undo(hist);
	}
	function doRedo() {
		batch.flush();
		hist = redo(hist);
	}

	onMount(() => {
		ready = true;
		// The preview now wears the real state: lift the boot script's hold on it.
		document.documentElement.removeAttribute("data-ts-code");
		const unbind = bindHistoryKeys(doUndo, doRedo);
		return () => {
			unbind();
			batch.drop();
		};
	});

	$effect(() => {
		const theme = $state.snapshot(hist.present) as StudioState;
		if (ready) untrack(() => saveState(theme));
	});

	return {
		get theme() {
			return hist.present;
		},
		get ready() {
			return ready;
		},
		get canUndo() {
			return hist.past.length > 0;
		},
		get canRedo() {
			return hist.future.length > 0;
		},
		patch: batch.add,
		replace,
		undo: doUndo,
		redo: doRedo,
		reset: () => replace(clone(FRESH_STATE)),
		// The theme on screen goes along, so the next one can differ from it.
		surprise: () => {
			const next = randomLook(Date.now(), hist.present, drawn);
			drawn.push((directionOf(next) as { id: string }).id);
			replace(next);
		},
	};
}

export type Editor = ReturnType<typeof createEditor>;
