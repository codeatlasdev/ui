import type { HTMLInputAttributes } from "svelte/elements";

/** A type's usual keyboard and autofill by default (#1213); an explicit `inputmode` / `autocomplete` wins. */
export const KEYBOARD: Record<string, Pick<HTMLInputAttributes, "inputmode" | "autocomplete">> = {
	email: { inputmode: "email", autocomplete: "email" },
	tel: { inputmode: "tel", autocomplete: "tel" },
	url: { inputmode: "url", autocomplete: "url" },
};
