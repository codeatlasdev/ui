// A shortcut string such as "Mod+B" or "Shift+V": Mod is Command on a Mac and Control elsewhere.

const isMac = () =>
	typeof navigator !== "undefined" &&
	/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** True when the event is the shortcut and the person is not typing in a field. */
export function matchesShortcut(e: KeyboardEvent, shortcut: string): boolean {
	if (e.defaultPrevented || e.repeat) return false;
	const t = e.target;
	if (
		t instanceof Element &&
		t.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])")
	)
		return false;
	const parts = shortcut.split("+").map((p) => p.trim().toLowerCase());
	const key = parts.pop();
	const want = new Set(parts);
	const mac = isMac();
	const mod = want.has("mod");
	const wantCtrl = want.has("ctrl") || (mod && !mac);
	const wantMeta = want.has("meta") || want.has("cmd") || (mod && mac);
	return (
		e.key.toLowerCase() === key &&
		e.ctrlKey === wantCtrl &&
		e.metaKey === wantMeta &&
		e.shiftKey === want.has("shift") &&
		e.altKey === want.has("alt")
	);
}

/** The label to show: "⌘B" on a Mac, "Ctrl+B" elsewhere; "Shift+V" stays. */
export function shortcutLabel(shortcut: string): string {
	const mac = isMac();
	return shortcut
		.split("+")
		.map((p) => {
			const k = p.trim();
			const l = k.toLowerCase();
			if (l === "mod") return mac ? "⌘" : "Ctrl";
			if (l === "cmd" || l === "meta") return "⌘";
			if (l === "alt") return mac ? "⌥" : "Alt";
			return k.length === 1 ? k.toUpperCase() : k;
		})
		.join(mac ? "" : "+");
}

/** The `aria-keyshortcuts` value ("Control+B", "Shift+V"). */
export function ariaShortcut(shortcut: string): string {
	const mac = isMac();
	return shortcut
		.split("+")
		.map((p) => {
			const l = p.trim().toLowerCase();
			if (l === "mod") return mac ? "Meta" : "Control";
			if (l === "ctrl") return "Control";
			if (l === "cmd") return "Meta";
			return p.trim().length === 1 ? p.trim().toUpperCase() : p.trim();
		})
		.join("+");
}
