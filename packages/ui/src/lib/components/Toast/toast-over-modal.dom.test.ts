import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./ToastOverModal.test.svelte";

stubPopoverApi();
const region = () => document.querySelectorAll<HTMLElement>(".ca-toaster");
const host = () => region()[0].closest("dialog")?.querySelector("h2")?.textContent ?? "page";

describe("the toast region over a modal (#2680)", () => {
	it("moves into the topmost dialog, and back home when it closes", async () => {
		const screen = render(Harness, {});
		expect(host()).toBe("page");
		await screen.rerender({ first: true });
		await until(() => host() === "Settings" || null);
		await screen.rerender({ first: true, second: true });
		await until(() => host() === "Delete?" || null);
		await screen.rerender({ first: true, second: false });
		await until(() => host() === "Settings" || null);
		await screen.rerender({ first: false, second: false });
		await until(() => host() === "page" || null);
		expect(region()).toHaveLength(1);
		expect(region()[0].parentElement?.dataset.testid).toBe("home");
		expect(region()[0].hasAttribute("popover")).toBe(false);
	});

	it("leaves nothing behind when the Toaster goes while it is in a dialog", async () => {
		const screen = render(Harness, { first: true });
		await until(() => host() === "Settings" || null);
		screen.unmount();
		expect(region()).toHaveLength(0);
	});
});
