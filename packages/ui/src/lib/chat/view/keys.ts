// The window's shortcuts. `Mod+Shift+J` and `Mod+Alt+J` of the proposal open browser consoles and downloads,
// so asking is `Alt+Shift+J` and expanding `Alt+Shift+M`; `code` is read because Option types symbols.
import { matchesShortcut } from "../../components/DisplayOptions/shortcut.js";

export type WindowKey = "toggle" | "ask" | "expand" | "switch";

const altShift = (e: KeyboardEvent, code: string) =>
	e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === code;

export function windowKey(e: KeyboardEvent, shortcut: string | undefined): WindowKey | undefined {
	if (e.defaultPrevented || e.repeat) return;
	if (altShift(e, "KeyJ")) return "ask";
	if (altShift(e, "KeyM")) return "expand";
	if (e.key === "F6" && !e.altKey && !e.ctrlKey && !e.metaKey) return "switch";
	if (!shortcut) return;
	// With a modifier it works while typing too, like the one that opens a command palette.
	const modified = /mod|ctrl|cmd|meta/i.test(shortcut);
	const event = modified ? ({ ...pick(e), target: null } as KeyboardEvent) : e;
	return matchesShortcut(event, shortcut) ? "toggle" : undefined;
}

const pick = (e: KeyboardEvent) => ({
	key: e.key,
	ctrlKey: e.ctrlKey,
	metaKey: e.metaKey,
	shiftKey: e.shiftKey,
	altKey: e.altKey,
	repeat: e.repeat,
	defaultPrevented: e.defaultPrevented,
});
