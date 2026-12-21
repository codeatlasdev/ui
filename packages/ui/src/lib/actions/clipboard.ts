import { attachable } from "./attachable.js";

export interface ClipboardOptions {
	/** What a click copies. */
	text: string;
	/** Called with the `copy` event once the copy succeeded; `event.detail` is the text. */
	oncopy?: (e: CustomEvent<string>) => void;
}

/**
 * Copies a text to the clipboard on click. Once it succeeded it fires a `copy` CustomEvent and calls `oncopy`
 * with it. Nothing happens where the Clipboard API is missing (a page without HTTPS).
 * @example `<button {@attach clipboard("some text")}>` · `<button {@attach clipboard({ text, oncopy: () => (copied = true) })}>`
 */
export const clipboard = /* @__PURE__ */ attachable<
	HTMLElement,
	string | ClipboardOptions,
	{ oncopy?: (e: CustomEvent<string>) => void }
>((node, param) => {
	const read = (p: string | ClipboardOptions) => (typeof p === "string" ? { text: p } : p);
	let opts: ClipboardOptions = read(param);

	async function handleClick() {
		try {
			const { text } = opts;
			await navigator.clipboard.writeText(text);
			const event = new CustomEvent("copy", { detail: text });
			node.dispatchEvent(event);
			opts.oncopy?.(event);
		} catch {
			// clipboard API not available (e.g. non-HTTPS)
		}
	}

	const onclick = () => void handleClick();
	node.addEventListener("click", onclick);

	return {
		update(next) {
			opts = read(next);
		},
		destroy() {
			node.removeEventListener("click", onclick);
		},
	};
});
