import { describe, expect, it } from "bun:test";
import { click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Shell from "./Shell.test.svelte";
import { restoreShell } from "./shell-script.ts";
import { parseShellState, readStored, SHELL_KEY } from "./shell-state.ts";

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

	it("paints the app's value before hydration, over the stored one", () => {
		localStorage.setItem(SHELL_KEY, JSON.stringify({ panel: false }));
		restoreShell(readStored, parseShellState, [SHELL_KEY, "scroll"], null, null, null, true);
		expect(panel()).toBe("open");
		localStorage.removeItem(SHELL_KEY);
	});
});
