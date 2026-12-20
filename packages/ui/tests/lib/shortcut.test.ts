import { describe, expect, it } from "bun:test";
import { shortcut } from "../../src/lib/i18n/groups/shortcut.js";
import { formatShortcut } from "../../src/lib/utils/shortcut.js";

const names = shortcut.en;

describe("formatShortcut", () => {
	it("Mod is Command on Apple platforms and Control elsewhere", () => {
		expect(formatShortcut("Mod+K", true, names)).toEqual({
			text: "⌘K",
			spoken: "Command K",
			aria: "Meta+K",
		});
		expect(formatShortcut("Mod+K", false, names)).toEqual({
			text: "Ctrl+K",
			spoken: "Control K",
			aria: "Control+K",
		});
	});
	it("orders modifiers like the platform and accepts aliases", () => {
		expect(formatShortcut("shift+cmd+p", true, names).text).toBe("⇧⌘P");
		expect(formatShortcut("shift+cmd+p", false, names).text).toBe("Ctrl+Shift+P");
		expect(formatShortcut("Alt+Enter", true, names).text).toBe("⌥↵");
		expect(formatShortcut("Alt+Enter", false, names).spoken).toBe("Alt Enter");
	});
	it("names special keys in words", () => {
		expect(formatShortcut("Delete", false, names)).toEqual({
			text: "Del",
			spoken: "Delete",
			aria: "Delete",
		});
		expect(formatShortcut("Mod+ArrowUp", true, names).spoken).toBe("Command Up arrow");
	});
});

describe("formatShortcut sequences", () => {
	it('a space separates the keys of a sequence, spoken with "then"', () => {
		expect(formatShortcut("g i", false, names)).toEqual({
			text: "G I",
			spoken: "G then I",
			aria: "",
		});
		expect(formatShortcut("g shift+?", true, names).text).toBe("G ⇧?");
	});
	it("spaces around + still mean one chord", () => {
		expect(formatShortcut("Mod + K", false, names).text).toBe("Ctrl+K");
	});
});
