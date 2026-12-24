/** The panel's resize handle, loaded for a shell with `resizablePanel`: invisible at rest, so nothing waits for it. */
export const resizeHandle = { load: () => import("./PanelResizeHandle.svelte") };

/** Hands the handle to `set` once it is here; without it the panel keeps its width. */
export const loadResizeHandle = (
	set: (handle: typeof import("./PanelResizeHandle.svelte").default) => void
) =>
	void resizeHandle.load().then(
		(m) => set(m.default),
		() => {}
	);
