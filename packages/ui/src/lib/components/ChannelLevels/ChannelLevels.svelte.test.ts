import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { setLocale } from "../../i18n/index.js";
import ChannelLevels from "./ChannelLevels.svelte";

afterEach(() => setLocale("en"));

const channels = [
	{ id: "push", label: "Push", description: "On this phone" },
	{ id: "email", label: "Email" },
];

describe("ChannelLevels (#1161)", () => {
	it("one control per channel shows its level and reports a change", async () => {
		const onchange = vi.fn();
		const screen = await render(ChannelLevels, {
			channels,
			value: { push: "all", email: "off" },
			onchange,
		});
		await expect.element(screen.getByRole("radio", { name: "All" }).first()).toBeChecked();
		await expect
			.element(screen.getByRole("group", { name: "Email" }).getByRole("radio", { name: "Off" }))
			.toBeChecked();
		await screen
			.getByRole("group", { name: "Email" })
			.getByRole("radio", { name: "Mentions" })
			.click();
		expect(onchange).toHaveBeenCalledWith("email", "important");
		await expect.element(screen.getByText("On this phone")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a channel missing from value starts at the first level", async () => {
		const screen = await render(ChannelLevels, { channels, value: {} });
		await expect
			.element(screen.getByRole("group", { name: "Push" }).getByRole("radio", { name: "All" }))
			.toBeChecked();
	});

	it("takes its own levels and reads in pt-BR", async () => {
		setLocale("pt-BR");
		const screen = await render(ChannelLevels, { channels, value: {} });
		await expect.element(screen.getByRole("radio", { name: "Menções" }).first()).toBeVisible();
		const own = await render(ChannelLevels, {
			channels,
			levels: [
				{ value: "a", label: "Alpha" },
				{ value: "b", label: "Beta" },
			],
			value: { push: "b" },
		});
		await expect.element(own.getByRole("radio", { name: "Beta" }).first()).toBeChecked();
	});
});
