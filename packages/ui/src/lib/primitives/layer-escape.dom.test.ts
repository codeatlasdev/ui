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
