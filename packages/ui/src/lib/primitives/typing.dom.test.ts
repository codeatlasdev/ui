import { afterEach, describe, expect, it } from "bun:test";
import { matchesShortcut } from "../components/DisplayOptions/shortcut.ts";
import { controlOwnsKey } from "./typing.ts";

// One rule for "the user is typing in a field" (#1988), and the one place that needs another: the canvas, whose
// arrows and Space a radio, a slider or a checkbox inside a node use themselves.
const el = (html: string) => {
	document.body.innerHTML = html;
	return document.body.firstElementChild as HTMLElement;
};
const key = (target: HTMLElement, init: KeyboardEventInit) => {
	const e = new KeyboardEvent("keydown", { bubbles: true, ...init });
	Object.defineProperty(e, "target", { value: target });
	return e;
};
afterEach(() => document.body.replaceChildren());

describe("a shortcut and the typing rule (#1988)", () => {
	it("fires with focus on a checkbox, which does not take the key", () => {
		expect(
			matchesShortcut(key(el(`<input type="checkbox">`), { key: "b", ctrlKey: true }), "Ctrl+B")
		).toBe(true);
	});

	it("stays quiet in a text field, a textarea and editable content", () => {
		for (const html of [
			`<input type="search">`,
			`<textarea></textarea>`,
			`<div contenteditable="true">x</div>`,
		])
			expect(matchesShortcut(key(el(html), { key: "b", ctrlKey: true }), "Ctrl+B")).toBe(false);
	});
});

describe("canvas keys inside a node (#1988)", () => {
	it("leaves arrows and Space to a control that uses them", () => {
		for (const html of [
			`<input type="radio">`,
			`<input type="range">`,
			`<input type="checkbox">`,
			`<select></select>`,
		])
			expect(controlOwnsKey(el(html))).toBe(true);
		expect(controlOwnsKey(el(`<div tabindex="0">node</div>`))).toBe(false);
	});
});
