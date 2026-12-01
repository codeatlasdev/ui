import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { registerHotkey } from "../../stores/hotkeys.svelte.js";
import ShortcutsDialog from "./ShortcutsDialog.svelte";

let off: (() => void)[] = [];
afterEach(() => {
	for (const un of off) un();
	off = [];
	delete (navigator as { platform?: string }).platform;
});

const add = (keys: string, description: string, scope?: string) =>
	off.push(registerHotkey({ keys, scope, description, handler: () => {} }));

describe("ShortcutsDialog (#671)", () => {
	it("lists the registry grouped by scope, with platform keycaps", async () => {
		Object.defineProperty(navigator, "platform", { value: "MacIntel", configurable: true });
		add("mod+k", "Quick switcher");
		add("alt+arrowup", "Previous channel", "channels");
		add("g", "");
		await render(ShortcutsDialog, { open: true });
		const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
		await expect.element(dialog).toBeVisible();
		await expect.element(dialog.getByRole("heading", { name: "Global" })).toBeVisible();
		await expect.element(dialog.getByRole("heading", { name: "channels" })).toBeVisible();
		const text = dialog.element().textContent ?? "";
		expect(text).toContain("Quick switcher");
		expect(text).toContain("⌘K");
		expect(text).toContain("⌥↑");
		expect(text).toContain("Command K");
		expect(dialog.element().querySelectorAll("li")).toHaveLength(2);
	});

	it("shows Ctrl off Apple platforms and updates when a hotkey registers", async () => {
		Object.defineProperty(navigator, "platform", { value: "Win32", configurable: true });
		await render(ShortcutsDialog, { open: true });
		const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
		await expect.element(dialog).toBeVisible();
		expect(dialog.element().textContent).toContain("No shortcuts registered");
		add("mod+k", "Quick switcher");
		await expect.element(dialog).toMatchTextContent("Ctrl+K");
	});

	it("passes axe and takes scope labels", async () => {
		add("mod+k", "Quick switcher");
		await render(ShortcutsDialog, { open: true, scopeLabels: { global: "Everywhere" } });
		await expect.element(page.getByRole("heading", { name: "Everywhere" })).toBeVisible();
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});
