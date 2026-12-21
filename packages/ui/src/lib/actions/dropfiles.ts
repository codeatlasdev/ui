import { attachable } from "./attachable.js";

export interface DropFilesOptions {
	/** Called with the files dropped on the element or pasted while focus is inside it. */
	onfiles: (files: File[], source: "drop" | "paste") => void;
	/** Called as a drag enters (`true`) and leaves or ends (`false`): style the drop target. */
	onover?: (over: boolean) => void;
	/** Ignore drops and pastes. */
	disabled?: boolean;
}

/**
 * Takes files dropped on an element, and files pasted while focus is inside it (a screenshot, a copied image).
 * Only a drag that carries files, and a paste that carries files, are handled: a text paste goes on as usual.
 * @example `<div {@attach dropfiles({ onfiles: add })}>`
 */
export const dropfiles = /* @__PURE__ */ attachable<HTMLElement, DropFilesOptions>(
	(node, initial) => {
		let options = initial;
		const hasFiles = (dt: DataTransfer | null) => !!dt && Array.from(dt.types).includes("Files");
		// `dragenter`/`dragleave` fire for every child: count them to know when the drag really left.
		let depth = 0;

		const over = (e: DragEvent) => {
			if (options.disabled || !hasFiles(e.dataTransfer)) return;
			e.preventDefault();
		};
		const enter = (e: DragEvent) => {
			if (options.disabled || !hasFiles(e.dataTransfer)) return;
			if (depth++ === 0) options.onover?.(true);
		};
		const leave = () => {
			if (depth > 0 && --depth === 0) options.onover?.(false);
		};
		const drop = (e: DragEvent) => {
			if (!hasFiles(e.dataTransfer)) return;
			e.preventDefault();
			depth = 0;
			options.onover?.(false);
			const files = Array.from(e.dataTransfer?.files ?? []);
			if (!options.disabled && files.length > 0) options.onfiles(files, "drop");
		};
		const paste = (e: ClipboardEvent) => {
			const files = Array.from(e.clipboardData?.files ?? []);
			if (options.disabled || files.length === 0) return;
			e.preventDefault();
			options.onfiles(files, "paste");
		};

		node.addEventListener("dragenter", enter);
		node.addEventListener("dragover", over);
		node.addEventListener("dragleave", leave);
		node.addEventListener("drop", drop);
		node.addEventListener("paste", paste);
		return {
			update(next) {
				options = next;
			},
			destroy() {
				node.removeEventListener("dragenter", enter);
				node.removeEventListener("dragover", over);
				node.removeEventListener("dragleave", leave);
				node.removeEventListener("drop", drop);
				node.removeEventListener("paste", paste);
			},
		};
	}
);
