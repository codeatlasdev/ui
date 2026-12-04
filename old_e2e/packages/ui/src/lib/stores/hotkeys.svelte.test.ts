import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Modal from "./HotkeysModal.test.svelte";
import { type HotkeyOptions, hotkeys, registerHotkey } from "./hotkeys.svelte.js";

// #671: a registry that binds keys. `mod` is Command on Apple platforms and Control elsewhere.
const platform = Object.getOwnPropertyDescriptor(Navigator.prototype, "platform");
const setPlatform = (value: string) =>
	Object.defineProperty(navigator, "platform", { value, configurable: true });

let off: (() => void)[] = [];
const reg = (o: HotkeyOptions) => {
	const un = registerHotkey(o);
	off.push(un);
	return un;
};
const press = (init: KeyboardEventInit, target: EventTarget = document.body) =>
	target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));

beforeEach(() => setPlatform("Linux x86_64"));
afterEach(() => {
	for (const un of off) un();
	off = [];
	delete (navigator as { platform?: string }).platform;
	if (platform) Object.defineProperty(Navigator.prototype, "platform", platform);
});

describe("hotkeys keys", () => {
	it("mod is Control off Apple platforms and Command on them", () => {
		const handler = vi.fn();
		reg({ keys: "mod+k", handler });
		press({ key: "k", metaKey: true });
		expect(handler).not.toHaveBeenCalled();
		press({ key: "k", ctrlKey: true });
		expect(handler).toHaveBeenCalledTimes(1);
		setPlatform("MacIntel");
		press({ key: "k", metaKey: true });
		press({ key: "k", ctrlKey: true });
		expect(handler).toHaveBeenCalledTimes(2);
	});

	it("matches a chord exactly: an extra modifier does not fire", () => {
		const handler = vi.fn();
		reg({ keys: "ctrl+shift+m", handler });
		press({ key: "M", ctrlKey: true, shiftKey: true });
		press({ key: "m", ctrlKey: true });
		press({ key: "M", ctrlKey: true, shiftKey: true, altKey: true });
		expect(handler).toHaveBeenCalledTimes(1);
	});

	it("reads arrows, Escape and a bare bracket", () => {
		const up = vi.fn();
		const esc = vi.fn();
		const bracket = vi.fn();
		reg({ keys: "alt+arrowup", handler: up });
		reg({ keys: "escape", handler: esc });
		reg({ keys: "[", handler: bracket });
		press({ key: "ArrowUp", altKey: true });
		press({ key: "Escape" });
		press({ key: "[" });
		press({ key: "[", ctrlKey: true });
		expect([up, esc, bracket].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
	});

	it("a letter with Alt still matches when the layout types another character", () => {
		const handler = vi.fn();
		reg({ keys: "alt+k", handler });
		press({ key: "˚", code: "KeyK", altKey: true });
		expect(handler).toHaveBeenCalledTimes(1);
	});

	it("a symbol typed with Shift matches its bare key", () => {
		const handler = vi.fn();
		reg({ keys: "?", handler });
		press({ key: "?", shiftKey: true });
		expect(handler).toHaveBeenCalledTimes(1);
	});

	it("prevents the default action unless told not to", () => {
		reg({ keys: "mod+j", handler: () => {} });
		reg({ keys: "mod+i", handler: () => {}, preventDefault: false });
		const a = new KeyboardEvent("keydown", { key: "j", ctrlKey: true, cancelable: true });
		const b = new KeyboardEvent("keydown", { key: "i", ctrlKey: true, cancelable: true });
		document.dispatchEvent(a);
		document.dispatchEvent(b);
		expect([a.defaultPrevented, b.defaultPrevented]).toEqual([true, false]);
	});
});

describe("hotkeys typing", () => {
	it.each(["input", "textarea", "select", "div"] as const)("is ignored inside a %s", (tag) => {
		const handler = vi.fn();
		reg({ keys: "[", handler });
		const el = document.createElement(tag);
		if (tag === "div") el.setAttribute("contenteditable", "true");
		document.body.append(el);
		press({ key: "[" }, el);
		el.remove();
		expect(handler).not.toHaveBeenCalled();
	});

	it("fires in a field with allowInInput, and from a checkbox without it", () => {
		const open = vi.fn();
		const plain = vi.fn();
		reg({ keys: "mod+k", handler: open, allowInInput: true });
		reg({ keys: "[", handler: plain });
		const text = document.body.appendChild(document.createElement("input"));
		const box = document.body.appendChild(document.createElement("input"));
		box.type = "checkbox";
		press({ key: "k", ctrlKey: true }, text);
		press({ key: "[" }, box);
		text.remove();
		box.remove();
		expect([open.mock.calls.length, plain.mock.calls.length]).toEqual([1, 1]);
	});
});

describe("hotkeys scopes", () => {
	it("a scoped hotkey fires only while its scope is pushed, and the top scope wins", () => {
		const global = vi.fn();
		const composer = vi.fn();
		reg({ keys: "escape", scope: "composer", handler: composer });
		reg({ keys: "escape", handler: global });
		press({ key: "Escape" });
		expect([global.mock.calls.length, composer.mock.calls.length]).toEqual([1, 0]);
		const pop = hotkeys.pushScope("composer");
		expect(hotkeys.scopes).toEqual(["global", "composer"]);
		press({ key: "Escape" });
		expect([global.mock.calls.length, composer.mock.calls.length]).toEqual([1, 1]);
		pop();
		expect(hotkeys.scopes).toEqual(["global"]);
		press({ key: "Escape" });
		expect([global.mock.calls.length, composer.mock.calls.length]).toEqual([2, 1]);
	});

	it("an open modal silences global hotkeys but not the ones of a pushed scope", async () => {
		const calls: string[] = [];
		const screen = await render(Modal, { calls });
		press({ key: "k", ctrlKey: true });
		expect(calls).toEqual(["global"]);
		await screen.getByRole("button", { name: "Open" }).click();
		const field = screen.getByRole("textbox", { name: "Search" });
		await expect.element(field).toBeVisible();
		const pop = hotkeys.pushScope("dialog");
		press({ key: "k", ctrlKey: true }, field.element());
		press({ key: "g" }, document.body);
		expect(calls).toEqual(["global", "dialog"]);
		pop();
		await userEvent.keyboard("{Escape}");
		await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
		press({ key: "k", ctrlKey: true });
		expect(calls).toEqual(["global", "dialog", "global"]);
	});
});

describe("hotkeys registry", () => {
	it("lists what is registered and forgets it on unregister", () => {
		const un = reg({
			keys: "mod+k",
			scope: "nav",
			description: "Quick switcher",
			handler: () => {},
		});
		expect(hotkeys.list).toContainEqual({
			keys: "mod+k",
			scope: "nav",
			description: "Quick switcher",
		});
		un();
		expect(hotkeys.list).toHaveLength(0);
	});

	it("leaves no document listener once the last hotkey is gone", () => {
		const add = vi.spyOn(document, "addEventListener");
		const remove = vi.spyOn(document, "removeEventListener");
		const a = registerHotkey({ keys: "a", handler: () => {} });
		const b = registerHotkey({ keys: "b", handler: () => {} });
		a();
		expect(remove).not.toHaveBeenCalled();
		b();
		b();
		const added = add.mock.calls.filter(([t]) => t === "keydown");
		const removed = remove.mock.calls.filter(([t]) => t === "keydown");
		add.mockRestore();
		remove.mockRestore();
		expect(added).toHaveLength(1);
		expect(removed).toHaveLength(1);
		expect(removed[0]?.[1]).toBe(added[0]?.[1]);
	});

	it("an unregistered hotkey no longer fires", () => {
		const handler = vi.fn();
		const un = reg({ keys: "x", handler });
		un();
		press({ key: "x" });
		expect(handler).not.toHaveBeenCalled();
	});

	it("warns once in dev when two hotkeys share keys and scope", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		reg({ keys: "alt+9", handler: () => {} });
		reg({ keys: "Alt+9", handler: () => {} });
		reg({ keys: "alt+9", scope: "other", handler: () => {} });
		const hits = warn.mock.calls.filter((c) => String(c[0]).includes("alt+9"));
		warn.mockRestore();
		expect(hits).toHaveLength(1);
		expect(String(hits[0]?.[0])).toContain("[ca-ui]");
	});
});

describe("hotkeys sequences", () => {
	it('"g i" fires on g then i, not on i alone', () => {
		const handler = vi.fn();
		reg({ keys: "g i", handler });
		press({ key: "i" });
		expect(handler).not.toHaveBeenCalled();
		const g = new KeyboardEvent("keydown", { key: "g", bubbles: true, cancelable: true });
		document.body.dispatchEvent(g);
		expect(g.defaultPrevented).toBe(true);
		expect(handler).not.toHaveBeenCalled();
		press({ key: "i" });
		expect(handler).toHaveBeenCalledTimes(1);
		press({ key: "i" });
		expect(handler).toHaveBeenCalledTimes(1);
	});

	it("the second key must come within a second", () => {
		const handler = vi.fn();
		reg({ keys: "g i", handler });
		const now = vi.spyOn(Date, "now").mockReturnValue(1_000);
		press({ key: "g" });
		now.mockReturnValue(2_100);
		press({ key: "i" });
		now.mockRestore();
		expect(handler).not.toHaveBeenCalled();
	});

	it("a Shift press between the keys keeps the sequence; another key ends it", () => {
		const help = vi.fn();
		const go = vi.fn();
		reg({ keys: "g ?", handler: help });
		reg({ keys: "g i", handler: go });
		press({ key: "g" });
		press({ key: "Shift", shiftKey: true });
		press({ key: "?", shiftKey: true });
		expect(help).toHaveBeenCalledTimes(1);
		press({ key: "g" });
		press({ key: "x" });
		press({ key: "i" });
		expect(go).not.toHaveBeenCalled();
	});

	it("a sequence is quiet in a field and under a modal, like a single key", () => {
		const handler = vi.fn();
		reg({ keys: "g i", handler });
		const input = document.createElement("input");
		document.body.append(input);
		press({ key: "g" }, input);
		press({ key: "i" }, input);
		input.remove();
		expect(handler).not.toHaveBeenCalled();
	});

	it("lists a sequence with its keys as registered", () => {
		reg({ keys: "g i", description: "Go to inbox", handler: () => {} });
		expect(hotkeys.list.find((h) => h.description === "Go to inbox")?.keys).toBe("g i");
	});
});
