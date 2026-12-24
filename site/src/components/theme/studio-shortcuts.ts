/** Cmd/Ctrl+Z and Shift+Cmd/Ctrl+Z, left alone inside a text field. Returns the unbind. */
export function bindHistoryKeys(undo: () => void, redo: () => void): () => void {
	const onKey = (e: KeyboardEvent) => {
		if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
		const t = e.target as HTMLElement | null;
		if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
		e.preventDefault();
		if (e.shiftKey) redo();
		else undo();
	};
	addEventListener("keydown", onKey);
	return () => removeEventListener("keydown", onKey);
}
