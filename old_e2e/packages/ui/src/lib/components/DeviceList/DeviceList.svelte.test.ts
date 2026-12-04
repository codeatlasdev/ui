import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { setLocale } from "../../i18n/index.js";
import DeviceList from "./DeviceList.svelte";

afterEach(() => setLocale("en"));

const devices = [
	{ id: "d1", name: "Pixel 8", detail: "Android, seen today" },
	{ id: "d2", name: "Work laptop", detail: "Chrome, seen 3 days ago" },
];

describe("DeviceList (#1161)", () => {
	it("marks the current device and gives it no Disable", async () => {
		const ondisable = vi.fn();
		const screen = await render(DeviceList, { devices, current: "d1", ondisable });
		await expect.element(screen.getByText("This device")).toBeVisible();
		expect(screen.getByRole("button", { name: /Disable/ }).elements()).toHaveLength(1);
		await expect.element(screen.getByRole("button", { name: "Disable Work laptop" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Disable reports the device", async () => {
		const ondisable = vi.fn();
		const screen = await render(DeviceList, { devices, current: "d1", ondisable });
		await screen.getByRole("button", { name: "Disable Work laptop" }).click();
		expect(ondisable).toHaveBeenCalledWith(devices[1]);
	});

	it("says so when there is none, and reads in pt-BR", async () => {
		const empty = await render(DeviceList, { devices: [], current: "x", ondisable: () => {} });
		await expect.element(empty.getByText("No devices yet")).toBeVisible();
		empty.unmount();
		setLocale("pt-BR");
		const screen = await render(DeviceList, { devices, current: "d1", ondisable: () => {} });
		await expect.element(screen.getByText("Este dispositivo")).toBeVisible();
		await expect
			.element(screen.getByRole("button", { name: "Desativar Work laptop" }))
			.toBeVisible();
	});
});
