// Test fixture for defineStore: a class store defined at module level, the way an app does.
import { defineStore } from "./define-store.svelte.js";

export class EditorState {
	user = $state("nobody");
	draft = $state("");
	disposed = 0;
	label = $derived(`${this.user}: ${this.draft}`);

	dispose() {
		this.disposed++;
	}
}

export const [getEditor, setEditor] = defineStore(() => new EditorState(), { name: "editor" });
