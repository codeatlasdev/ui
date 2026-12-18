import { describe, expect, it, mock } from "bun:test";
import { q } from "../../../../tests/dom";
import {
	checkA11y,
	click,
	press,
	render,
	until,
} from "../../../../tests/dom-layer/render.svelte.ts";
import Switch from "./Switch.svelte";
import SwitchHarness from "./SwitchHarness.test.svelte";

// The DOM-layer half of Switch.svelte.test.ts (unrun in old_e2e/ since #1769) (#1354 pilot). Space is the browser's native activation of the checkbox
// (happy-dom does not fire the click), and the geometry tokens are layout: both stay in the browser file.
describe("Switch", () => {
	it("label names the switch; Enter toggles aria-checked and the bound value", async () => {
		const screen = render(SwitchHarness, { label: "Notifications" });
		const sw = screen.getByRole("switch", { name: "Notifications" });
		expect(sw.getAttribute("aria-checked")).toBe("false");
		expect(await checkA11y(screen.container)).toHaveNoViolations();

		await press(sw, "Enter");
		expect(sw.getAttribute("aria-checked")).toBe("true");
		expect(q(screen.container, '[data-testid="bound"]').textContent).toBe("true");
		expect(await checkA11y(screen.container)).toHaveNoViolations();

		await press(sw, "Enter");
		expect(sw.getAttribute("aria-checked")).toBe("false");
		expect(q(screen.container, '[data-testid="bound"]').textContent).toBe("false");
	});

	it("clicking the label toggles and calls onchange", async () => {
		const onchange = mock();
		const screen = render(SwitchHarness, { label: "Dark mode", onchange });
		await click(screen.getByText("Dark mode"));
		expect(onchange).toHaveBeenCalledWith(true);
		expect((screen.getByRole("switch", { name: "Dark mode" }) as HTMLInputElement).checked).toBe(
			true
		);
	});

	it("starts checked when bound value is true", () => {
		const screen = render(SwitchHarness, { label: "On", initial: true });
		expect(screen.getByRole("switch", { name: "On" }).getAttribute("aria-checked")).toBe("true");
	});

	it("disabled does not toggle", async () => {
		const onchange = mock();
		const screen = render(SwitchHarness, { label: "Locked", disabled: true, onchange });
		const sw = screen.getByRole("switch", { name: "Locked" }) as HTMLInputElement;
		expect(sw.disabled).toBe(true);
		await click(sw);
		expect(onchange).not.toHaveBeenCalled();
	});

	it("onsave cancel puts the switch back with no status and no retry", async () => {
		let asked = 0;
		const screen = render(Switch, {
			label: "Full bypass",
			checked: false,
			onsave: async () => {
				asked++;
				return "cancel";
			},
		});
		const sw = screen.getByRole("switch", { name: "Full bypass" }) as HTMLInputElement;
		await click(sw);
		await until(() => asked === 1);
		await until(() => sw.getAttribute("aria-checked") === "false");
		expect(sw.checked).toBe(false);
		expect(screen.container.querySelector("[data-autosave]")?.getAttribute("data-autosave")).toBe(
			"idle"
		);
		expect(screen.queryByRole("alert")).toBeNull();
		expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("onsave refusal keeps the position and offers Try again", async () => {
		const screen = render(Switch, {
			label: "Full bypass",
			checked: false,
			onsave: async () => false,
		});
		const sw = screen.getByRole("switch", { name: "Full bypass" }) as HTMLInputElement;
		await click(sw);
		await until(() => screen.queryByRole("button", { name: "Try again" }));
		expect(sw.getAttribute("aria-checked")).toBe("true");
	});
});
