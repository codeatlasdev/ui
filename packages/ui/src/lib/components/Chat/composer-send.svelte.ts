// ─── MessageComposer: a send that only clears what was accepted ─────────────────────────────────────
import { SvelteSet } from "svelte/reactivity";
import { type DraftState, useComposerDraft } from "./composer-draft.svelte.js";
import { clearDraft, readDraft, writeDraft } from "./composer.js";

export interface ComposerState extends DraftState {
	files(): File[];
	setFiles(v: File[]): void;
}

/** What is left of `now` once `sent` went out: what was typed after it, or all of it when it changed. */
function unsent(now: string, sent: string): string {
	if (now === sent) return "";
	const after = now.slice(sent.length);
	return now.startsWith(sent) && /^\s/.test(after) ? after.trimStart() : now;
}

/** Call at component init. */
export function useComposerSend(state: ComposerState) {
	const draft = useComposerDraft(state);

	/** The conversations with a send on its way. */
	const pending = new SvelteSet<string | undefined>();

	/** An accepted send: drops what went out, from the conversation it was written in. */
	function accepted(key: string | undefined, raw: string, sent: File[]) {
		state.setFiles(state.files().filter((f) => !sent.includes(f)));
		if (key === state.key()) {
			draft.cancel();
			const rest = unsent(state.value(), raw);
			state.setValue(rest);
			if (key !== undefined) writeDraft(key, rest);
		} else if (key !== undefined) writeDraft(key, unsent(readDraft(key), raw));
	}

	return {
		get pending() {
			return pending.has(state.key());
		},
		/**
		 * Runs `send` and clears on success. `false` or a rejection keeps text, files and draft; a promise
		 * keeps them until it resolves. Anything else clears at once.
		 */
		submit(send: () => unknown, done: () => void, failed: () => void) {
			const key = state.key();
			const raw = state.value();
			const sent = state.files().slice();
			const result = send();
			if (result === false) return;
			if (typeof (result as PromiseLike<unknown> | undefined)?.then !== "function") {
				state.setValue("");
				state.setFiles([]);
				draft.cancel();
				if (key !== undefined) clearDraft(key);
				done();
				return;
			}
			pending.add(key);
			const refused = () => {
				pending.delete(key);
				failed();
			};
			(result as PromiseLike<unknown>).then((ok) => {
				if (ok === false) return refused();
				pending.delete(key);
				accepted(key, raw, sent);
				done();
			}, refused);
		},
	};
}
