/** Modifier of a shortcut spec. `Mod` is Command on Apple platforms and Control everywhere else. */
type Modifier = "mod" | "ctrl" | "alt" | "shift";

/** Words for the spoken form of a shortcut, from the `shortcut` message group. */
export type ShortcutNames = Record<
	| "command"
	| "control"
	| "shift"
	| "option"
	| "alt"
	| "enter"
	| "escape"
	| "backspace"
	| "delete"
	| "tab"
	| "space"
	| "up"
	| "down"
	| "left"
	| "right"
	| "sequence",
	string
>;

export interface FormattedShortcut {
	/** What the keycap shows: `⌘⇧P` on Apple platforms, `Ctrl+Shift+P` elsewhere. */
	text: string;
	/** The same keys in words, for a screen reader: `Command Shift P`. */
	spoken: string;
	/** The `aria-keyshortcuts` value: `Meta+Shift+P` or `Control+Shift+P`. */
	aria: string;
}

const ORDER: Modifier[] = ["ctrl", "alt", "shift", "mod"];
const ALIASES: Record<string, Modifier> = {
	mod: "mod",
	cmd: "mod",
	command: "mod",
	meta: "mod",
	ctrl: "ctrl",
	control: "ctrl",
	alt: "alt",
	option: "alt",
	opt: "alt",
	shift: "shift",
};
// glyph on Apple platforms, label elsewhere, ARIA key name, `ShortcutNames` entry
const KEYS: Record<string, [string, string, string, keyof ShortcutNames]> = {
	enter: ["↵", "Enter", "Enter", "enter"],
	escape: ["⎋", "Esc", "Escape", "escape"],
	esc: ["⎋", "Esc", "Escape", "escape"],
	backspace: ["⌫", "Backspace", "Backspace", "backspace"],
	delete: ["⌦", "Del", "Delete", "delete"],
	del: ["⌦", "Del", "Delete", "delete"],
	tab: ["⇥", "Tab", "Tab", "tab"],
	space: ["␣", "Space", "Space", "space"],
	arrowup: ["↑", "↑", "ArrowUp", "up"],
	arrowdown: ["↓", "↓", "ArrowDown", "down"],
	arrowleft: ["←", "←", "ArrowLeft", "left"],
	arrowright: ["→", "→", "ArrowRight", "right"],
};
const APPLE_GLYPH: Record<Modifier, string> = { ctrl: "⌃", alt: "⌥", shift: "⇧", mod: "⌘" };

/** Whether this device uses Command and Option keycaps. Browser only: on the server there is no platform to read. */
export function isApplePlatform(): boolean {
	return (
		typeof navigator !== "undefined" &&
		/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
	);
}

/**
 * Turns a platform-neutral shortcut (`"Mod+Shift+P"`, `"Alt+Enter"`, `"Delete"`) into the keycap text,
 * the spoken form and the `aria-keyshortcuts` value for one platform. Modifiers are `Mod`, `Ctrl`, `Alt`,
 * `Shift` (case-insensitive; `Cmd`, `Meta`, `Option` are accepted); the last part is the key. A space makes a
 * sequence (`"g i"`): keycaps `G I`, spoken `G then I`, and no `aria` value, since `aria-keyshortcuts` cannot
 * express a sequence (a space there means "or").
 */
export function formatShortcut(
	spec: string,
	apple: boolean,
	names: ShortcutNames
): FormattedShortcut {
	const chords = spec
		.trim()
		.replace(/\s*\+\s*/g, "+")
		.split(/\s+/);
	if (chords.length === 1) return formatChord(chords[0] ?? "", apple, names);
	const each = chords.map((c) => formatChord(c, apple, names));
	return {
		text: each.map((f) => f.text).join(" "),
		spoken: each.map((f) => f.spoken).join(` ${names.sequence} `),
		aria: "",
	};
}

function formatChord(spec: string, apple: boolean, names: ShortcutNames): FormattedShortcut {
	const parts = spec
		.split("+")
		.map((p) => p.trim())
		.filter(Boolean);
	const keyPart = parts.pop() ?? "";
	const mods = new Set<Modifier>();
	for (const p of parts) {
		const name = p.toLowerCase();
		const m = Object.hasOwn(ALIASES, name) ? ALIASES[name] : undefined;
		if (m) mods.add(m);
	}
	// On a PC `Mod` is Control, so `Mod+Ctrl` is one key.
	if (!apple && mods.has("mod")) {
		mods.delete("mod");
		mods.add("ctrl");
	}
	const ordered = ORDER.filter((m) => mods.has(m));
	const lower = keyPart.toLowerCase();
	const special = Object.hasOwn(KEYS, lower) ? KEYS[lower] : undefined;
	const key = special
		? special[apple ? 0 : 1]
		: keyPart.length === 1
			? keyPart.toUpperCase()
			: keyPart;
	const keyAria = special ? special[2] : keyPart.length === 1 ? keyPart.toUpperCase() : keyPart;
	const keySpoken = special ? names[special[3]] : key;

	const spokenMod = (m: Modifier) =>
		m === "mod"
			? names.command
			: m === "ctrl"
				? names.control
				: m === "alt"
					? apple
						? names.option
						: names.alt
					: names.shift;
	const ariaMod = (m: Modifier) =>
		m === "mod" ? "Meta" : m === "ctrl" ? "Control" : m === "alt" ? "Alt" : "Shift";
	const textMod = (m: Modifier) =>
		apple ? APPLE_GLYPH[m] : m === "ctrl" ? "Ctrl" : m === "alt" ? "Alt" : "Shift";

	return {
		text: [...ordered.map(textMod), key].join(apple ? "" : "+"),
		spoken: [...ordered.map(spokenMod), keySpoken].join(" "),
		aria: [...ordered.map(ariaMod), keyAria].join("+"),
	};
}
