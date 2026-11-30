import { Settings } from "@lucide/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { VIEWPORTS } from "../../../../tests/viewports";
import { colorScheme } from "../../stores/color-scheme.svelte";
import AccountMenu from "./AccountMenu.svelte";

const base = () => ({
	name: "Ana Lima",
	email: "ana@example.com",
	items: [{ label: "Settings", icon: Settings, onclick: vi.fn() }],
});
const trigger = () => page.getByRole("button", { name: "Account menu, Ana Lima" });

afterEach(() => colorScheme.setPreference("light"));

describe("AccountMenu at 390px (#1178)", () => {
	it("opens a sheet with name, email, theme, settings and sign out", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(AccountMenu, { ...base(), onSignOut: vi.fn() });
		await trigger().click();
		const sheet = page.getByRole("dialog", { name: "Account" });
		await expect.element(sheet).toBeVisible();
		await expect.element(sheet.getByText("Ana Lima")).toBeVisible();
		await expect.element(sheet.getByText("ana@example.com")).toBeVisible();
		await expect.element(sheet.getByRole("radio", { name: "System" })).toBeVisible();
		await expect.element(sheet.getByRole("button", { name: "Settings" })).toBeVisible();
		await expect.element(sheet.getByRole("button", { name: "Sign out" })).toBeVisible();
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("runs an item and closes the sheet", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const props = base();
		await render(AccountMenu, props);
		await trigger().click();
		await page.getByRole("button", { name: "Settings" }).click();
		expect(props.items[0].onclick).toHaveBeenCalledOnce();
		await expect.element(page.getByRole("dialog", { name: "Account" })).not.toBeInTheDocument();
	});

	it("picks the theme in three states", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(AccountMenu, base());
		await trigger().click();
		await expect.element(page.getByRole("radio", { name: "Light" })).toBeChecked();
		await page.getByRole("radio", { name: "Dark" }).click();
		expect(colorScheme.preference).toBe("dark");
		expect(document.documentElement.classList.contains("dark")).toBe(true);
		await page.getByRole("radio", { name: "System" }).click();
		expect(colorScheme.preference).toBe("system");
		expect(document.documentElement.classList.contains("dark")).toBe(
			matchMedia("(prefers-color-scheme: dark)").matches
		);
	});
});

describe("AccountMenu at 1280px (#1178)", () => {
	it("opens the same content as a dropdown", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(AccountMenu, { ...base(), onSignOut: vi.fn() });
		await trigger().click();
		const menu = page.getByRole("menu");
		await expect.element(menu).toBeVisible();
		await expect.element(menu.getByText("Ana Lima")).toBeVisible();
		await expect.element(menu.getByText("ana@example.com")).toBeVisible();
		await expect.element(menu.getByRole("menuitem", { name: "Settings" })).toBeVisible();
		await expect.element(menu.getByRole("menuitemradio", { name: "System" })).toBeVisible();
		await expect.element(menu.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("sets the theme from the menu radios", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(AccountMenu, base());
		await trigger().click();
		await page.getByRole("menuitemradio", { name: "Dark" }).click();
		expect(colorScheme.preference).toBe("dark");
	});
});

describe("AccountMenu sign out (#1178)", () => {
	it("signs out at once without confirmSignOut", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onSignOut = vi.fn();
		await render(AccountMenu, { ...base(), onSignOut });
		await trigger().click();
		await page.getByRole("menuitem", { name: "Sign out" }).click();
		expect(onSignOut).toHaveBeenCalledOnce();
	});

	it("asks first with confirmSignOut, and signs out only when confirmed", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onSignOut = vi.fn();
		const screen = await render(AccountMenu, { ...base(), onSignOut, confirmSignOut: true });
		await trigger().click();
		await page.getByRole("menuitem", { name: "Sign out" }).click();
		const dialog = page.getByRole("alertdialog", { name: "Sign out?" });
		await expect.element(dialog).toBeVisible();
		expect(onSignOut).not.toHaveBeenCalled();
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await dialog.getByRole("button", { name: "Sign out" }).click();
		expect(onSignOut).toHaveBeenCalledOnce();
	});

	it("keeps the session when the confirmation is cancelled", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onSignOut = vi.fn();
		await render(AccountMenu, { ...base(), onSignOut, confirmSignOut: true });
		await trigger().click();
		await page.getByRole("button", { name: "Sign out" }).click();
		await page
			.getByRole("alertdialog", { name: "Sign out?" })
			.getByRole("button", { name: "Cancel" })
			.click();
		expect(onSignOut).not.toHaveBeenCalled();
	});
});
