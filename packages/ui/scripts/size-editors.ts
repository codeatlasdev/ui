/** The budgets of the block editors (`./content`, `./editor`): what loads with them, then each part loaded on first use. */
import { peers } from "./size-chat.ts";
import type { Entry } from "./size-lib.js";

// The field with `{{` suggestions and the image upload control load when a document first needs them.
const PARTS = ["content/VariableField", "content/IssueList", "content/ImageField"];
const LAZY = PARTS.map((file) => `*/${file.split("/").at(-1)}.svelte`);
// EmailBuilder also loads the block list itself after the settings and the preview.
const EMAIL = [...PARTS, "content/BlockEditor"];

export const EDITOR_ENTRIES: Entry[] = [
	peers("./content", "content/index.js", LAZY),
	...EMAIL.map((file): Entry => ({
		name: `./content: part, ${file.split("/").at(-1)}`,
		js: `export { default } from "./${file}.svelte";`,
		requires: `${file}.svelte`,
	})),
	peers("./editor", "editor/index.js", [
		"lexical",
		"@lexical/rich-text",
		"@lexical/history",
		...LAZY,
		"*/BlockEditor.svelte",
	]),
];
