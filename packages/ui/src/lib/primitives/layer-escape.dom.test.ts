import { afterEach, describe, expect, it } from "bun:test";
import { type LayerHandle, openLayer } from "./layer.js";

// #2189: a dialog's native `cancel` can be prevented only a few times in a row, so the key itself must be consumed.
// The limit exists in a browser only (checked by hand in Chromium and WebKit); here, that no close request is left.
const open: LayerHandle[] = [];
afterEach(() => {
	while (open.length) open.pop()?.close();
	document.body.replaceChildren();
});
const layer = (el: HTMLElement, kind: "modal" | "popover", escape?: boolean) => {
	// happy-dom has no popover methods.
	Object.assign(el, { showPopover() {}, hidePopover() {} });
	document.body.append(el);
	let dismissed = 0;
	open.push(openLayer(el, { kind, escape, onDismiss: () => dismissed++ }));
	return () => dismissed;
};
const escape = (from: Element) => {
	const e = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
	from.dispatchEvent(e);
	return e.defaultPrevented;
};

describe("Escape while a modal is open", () => {
	it("goes to the menu on top and is consumed", () => {
		const dialog = document.createElement("dialog");
		const modal = layer(dialog, "modal");
		const menu = layer(document.createElement("div"), "popover");
		expect(escape(dialog)).toBe(true);
		expect([menu(), modal()]).toEqual([1, 0]);
	});

	it("is consumed after the content saw it when the modal refuses it", () => {
		const dialog = document.createElement("dialog");
		const input = dialog.appendChild(document.createElement("input"));
		let seen: boolean | undefined;
		input.addEventListener("keydown", (e) => {
			seen = e.defaultPrevented;
		});
		const modal = layer(dialog, "modal", false);
		expect(escape(input)).toBe(true);
		expect(seen).toBe(false);
		expect(modal()).toBe(0);
	});

	it("is left to the browser when only a menu is open", () => {
		const menu = layer(document.createElement("div"), "popover");
		expect(escape(document.body)).toBe(false);
		expect(menu()).toBe(1);
	});
});

// A list closed by the press was off the stack by the click, which then closed the sheet under it (#2872).
describe("a press on the scrim", () => {
	const press = (el: HTMLElement, detail = 1) => {
		for (const type of ["pointerdown", "click"])
			el.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 5, clientY: 5, detail }));
	};
	const sheet = () => {
		const dialog = document.createElement("dialog");
		dialog.getBoundingClientRect = () => new DOMRect(0, 300, 390, 500);
		return dialog;
	};

	it("closes the list on top, and the next one the layer under it", () => {
		const dialog = sheet();
		const modal = layer(dialog, "modal");
		const list = document.createElement("div");
		Object.assign(list, { showPopover() {}, hidePopover() {} });
		document.body.append(list);
		let closed = 0;
		const handle = openLayer(list, {
			kind: "popover",
			onDismiss: () => (closed++, handle.close()),
		});
		press(dialog);
		expect([closed, modal()]).toEqual([1, 0]);
		press(dialog);
		expect([closed, modal()]).toEqual([1, 1]);
	});

	// With the keyboard open the press takes the focus from the field before the click: the tap was ignored (#2882).
	it("closes the layer when the press moves the focus out of a field in it", () => {
		const dialog = sheet();
		const field = dialog.appendChild(document.createElement("input"));
		const modal = layer(dialog, "modal");
		field.focus();
		const at = { bubbles: true, clientX: 5, clientY: 5, detail: 1 };
		dialog.dispatchEvent(new MouseEvent("pointerdown", at));
		dialog.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
		dialog.dispatchEvent(new MouseEvent("click", at));
		expect(modal()).toBe(1);
	});

	// The second tap on the button that opened it lands on the scrim (#2877). The browser counts it: `detail` is 2.
	it("does not close the layer when it is the second half of a double tap", () => {
		const dialog = sheet();
		const modal = layer(dialog, "modal");
		press(dialog, 2);
		expect(modal()).toBe(0);
		press(dialog);
		expect(modal()).toBe(1);
	});
});
