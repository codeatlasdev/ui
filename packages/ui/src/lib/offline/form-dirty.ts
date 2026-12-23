// Has the person typed something this page would lose?

const DIRTY_ATTR = "data-ca-dirty";
const edited = new Set<Element>();
let tracking = false;

const isControl = (el: EventTarget | null): el is HTMLElement =>
	el instanceof HTMLElement &&
	(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);

/** Starts the one document listener that remembers which forms the user has edited. */
export function trackEdits() {
	if (tracking || typeof document === "undefined") return;
	tracking = true;
	const mark = (e: Event) => {
		if (isControl(e.target)) edited.add(e.target.closest("form") ?? e.target);
	};
	for (const type of ["input", "change"]) document.addEventListener(type, mark, true);
	// A submitted or reset form holds nothing the user would lose.
	const clear = (e: Event) => void edited.delete(e.target as Element);
	for (const type of ["submit", "reset"]) document.addEventListener(type, clear, true);
}

/**
 * Whether the user has typed into a form (or other field) on this page and not submitted it, or an element
 * carries `data-ca-dirty` (set it from your own state for a form the browser cannot see, such as a rich text
 * editor). A reload while this is true loses their work.
 */
export function isFormDirty(): boolean {
	if (typeof document === "undefined") return false;
	// Edits are only seen from the first call on: call it (or start `releaseWatch`) before the user types.
	trackEdits();
	for (const el of edited) if (!el.isConnected) edited.delete(el);
	return (
		edited.size > 0 ||
		document.querySelector(`[${DIRTY_ATTR}]:not([${DIRTY_ATTR}="false"])`) !== null
	);
}

/** Forgets every edit tracked so far (tests, or after your own save that bypasses `submit`). */
export function clearFormDirty(): void {
	edited.clear();
}
