import { describe, expect, it } from "bun:test";
import { click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Shell from "./Shell.test.svelte";

const panel = () => document.documentElement.getAttribute("data-ca-panel");

describe("AppShellLayout panelOpen", () => {
	it("takes the app's value over the default and reports a change made inside", async () => {
		const changes: boolean[] = [];
		const screen = render(Shell, {
			navigation: "rail",
			panelOpen: false,
			persistPanel: true,
			onPanelOpenChange: (open: boolean) => changes.push(open),
		});
		expect(panel()).toBe("closed");
		await click(screen.container.querySelector(".ca-rail__icon") as HTMLElement);
		expect(changes).toEqual([true]);
		expect(panel()).toBe("open");
	});
});
