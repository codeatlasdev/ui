import { describe, expect, it } from "bun:test";
import {
	IDLE,
	type KeySpec,
	type KeyState,
	LAYOUTS,
	press,
} from "../../src/lib/components/VirtualKeyboard/keyboard.js";

// #1152: what each key of the on-screen keyboard does to the value. Pure, no DOM.
const ch = (char: string): KeySpec => ({ kind: "char", char, span: 2 });
const accent = (char: string): KeySpec => ({ kind: "accent", char, span: 2 });
const key = (kind: KeySpec["kind"]): KeySpec => ({ kind, span: 2 });

/** Presses in order from an empty value. */
function run(keys: KeySpec[], max?: number): { value: string; state: KeyState } {
	let value = "";
	let state = IDLE;
	for (const k of keys) ({ value, state } = press(value, k, state, max));
	return { value, state };
}
const all = (layout: keyof typeof LAYOUTS) =>
	LAYOUTS[layout].rows.flat().map((k) => k.char ?? k.kind);

describe("on-screen keyboard layouts (#1152)", () => {
	it("pt-BR has ç, the four accents and the digits", () => {
		const keys = all("qwerty");
		for (const k of ["ç", "´", "`", "^", "~", "0", "9", "q", "m", "@", ".", "-"])
			expect(keys, k).toContain(k);
		expect(keys).toContain("space");
		expect(keys).toContain("enter");
	});

	it("every row fills the grid exactly", () => {
		const { columns, rows } = LAYOUTS.qwerty;
		expect(rows).toHaveLength(5);
		for (const row of rows) expect(row.reduce((n, k) => n + k.span, 0)).toBe(columns);
	});

	it("numeric is a 3x4 pad: 0-9, clear and backspace", () => {
		const { columns, rows } = LAYOUTS.numeric;
		expect(columns).toBe(3);
		expect(rows.map((r) => r.length)).toEqual([3, 3, 3, 3]);
		expect(all("numeric").sort()).toEqual(
			["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "backspace", "clear"].sort()
		);
	});
});

describe("press (#1152)", () => {
	it("types a character, ç included", () => {
		expect(run([ch("a"), ch("ç"), ch("o")]).value).toBe("aço");
	});

	it("shift capitalises one character and lets go", () => {
		const r = run([key("shift"), ch("a"), ch("b")]);
		expect(r.value).toBe("Ab");
		expect(r.state.shift).toBe(false);
		expect(run([key("shift"), key("shift"), ch("a")]).value).toBe("a");
		expect(run([key("shift"), ch("ç")]).value).toBe("Ç");
	});

	it("an accent key composes with the next vowel", () => {
		expect(run([accent("´"), ch("a")]).value).toBe("á");
		expect(run([accent("`"), ch("a")]).value).toBe("à");
		expect(run([accent("^"), ch("e")]).value).toBe("ê");
		expect(run([accent("~"), ch("a")]).value).toBe("ã");
		expect(run([accent("~"), ch("o")]).value).toBe("õ");
		expect(run([accent("´"), key("shift"), ch("e")]).value).toBe("É");
	});

	it("an accent that does not compose is typed before the letter", () => {
		expect(run([accent("~"), ch("k")]).value).toBe("~k");
		expect(run([accent("´"), ch("1")]).value).toBe("´1");
	});

	it("an accent then space types the accent itself", () => {
		expect(run([accent("´"), key("space")]).value).toBe("´");
		expect(run([key("space")]).value).toBe(" ");
	});

	it("the same accent key again disarms it, another one replaces it", () => {
		expect(run([accent("´"), accent("´")]).state.accent).toBeNull();
		expect(run([accent("´"), accent("~"), ch("a")]).value).toBe("ã");
	});

	it("backspace disarms an armed accent first, then deletes a character", () => {
		const armed = run([ch("a"), ch("b"), accent("´"), key("backspace")]);
		expect(armed).toEqual({ value: "ab", state: IDLE });
		expect(run([ch("a"), ch("b"), key("backspace")]).value).toBe("a");
		expect(run([key("backspace")]).value).toBe("");
	});

	it("clear empties the value", () => {
		expect(run([ch("1"), ch("2"), key("clear")]).value).toBe("");
	});

	it("maxlength stops typing and keeps the state it was in", () => {
		expect(run([ch("1"), ch("2"), ch("3")], 2).value).toBe("12");
		// "~k" would be 2 characters: with room for 1 it is dropped whole, never half typed.
		expect(run([ch("a"), accent("~"), ch("k")], 2).value).toBe("a");
	});

	it("enter changes nothing", () => {
		expect(run([ch("1"), key("enter")]).value).toBe("1");
	});
});
