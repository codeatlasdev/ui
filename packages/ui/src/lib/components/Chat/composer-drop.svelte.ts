// ─── MessageComposer: files pasted or dragged in ────────────────────────────────────────────────────

/** Handlers that hand pasted or dropped files to `add`; `dragging` while files hover the composer. */
export function useComposerDrop(disabled: () => boolean, add: (files: File[]) => void) {
	let dragging = $state(false);
	const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
	return {
		get dragging() {
			return dragging;
		},
		onpaste(e: ClipboardEvent) {
			const got = Array.from(e.clipboardData?.files ?? []);
			if (got.length === 0) return;
			e.preventDefault();
			add(got);
		},
		ondragover(e: DragEvent) {
			if (disabled() || !hasFiles(e)) return;
			e.preventDefault();
			dragging = true;
		},
		ondragleave() {
			dragging = false;
		},
		ondrop(e: DragEvent) {
			dragging = false;
			if (disabled() || !hasFiles(e)) return;
			e.preventDefault();
			add(Array.from(e.dataTransfer?.files ?? []));
		},
	};
}
