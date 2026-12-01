import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./InitialFocus.test.svelte";

// #1229 case A: Sheet, Dialog and Drawer opened with focus on their first focusable, the close
// button. WebKit matches `:focus-visible` there after a tap or a click, so a ring sat on the X of
// every sheet opened by touch. Like AlertDialog, Lightbox and MobilePane they now open on the panel
// itself; Tab reaches the close button, and a field the app asks to focus still gets it.
const dialog = () => document.querySelector("dialog[open]") as HTMLDialogElement;

describe("modal initial focus (#1229)", () => {
	for (const kind of ["dialog", "sheet", "drawer"] as const) {
		it(`${kind}: opens with focus on the panel, not on the close button`, async () => {
			await render(Harness, { kind });
			await page.getByRole("button", { name: "Open" }).click();
			await expect.poll(() => dialog()).toBeTruthy();
			await expect.poll(() => document.activeElement).toBe(dialog());
			await userEvent.tab();
			expect(document.activeElement?.closest("dialog")).toBe(dialog());
			expect(document.activeElement).not.toBe(dialog());
		});

		it(`${kind}: Escape hands focus back while the exit plays (AC13)`, async () => {
			// A long exit: under load the Escape round trip (CDP) outlasted the 150 ms one, and the panel was gone
			// before the next line ran (#1560). Focus must still move at once, not when the exit ends.
			document.documentElement.style.setProperty("--ca-enter-scale", "100");
			try {
				await render(Harness, { kind });
				const open = page.getByRole("button", { name: "Open" });
				await open.click();
				await expect.poll(() => document.activeElement).toBe(dialog());
				const panel = dialog();
				await userEvent.keyboard("{Escape}");
				// Still mounted for its exit animation, yet focus is already on the trigger: the page answers
				// at once, not when the animation ends (#1056 item 2).
				expect(panel.isConnected).toBe(true);
				expect(document.activeElement).toBe(open.element());
			} finally {
				document.documentElement.style.removeProperty("--ca-enter-scale");
			}
		});

		it(`${kind}: use:autofocus and the autofocus attribute still win`, async () => {
			for (const field of ["action", "attr"] as const) {
				const screen = await render(Harness, { kind, field });
				await page.getByRole("button", { name: "Open" }).click();
				await expect
					.poll(() => (document.activeElement as HTMLElement | null)?.getAttribute("aria-label"))
					.toBe("Name");
				screen.unmount();
			}
		});
	}
});
