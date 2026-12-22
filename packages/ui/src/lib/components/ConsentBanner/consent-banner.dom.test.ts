import { beforeEach, describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	press,
	queryByRole,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { createConsent } from "../../analytics/consent.ts";
import Harness from "./ConsentBanner.test.svelte";

const banner = () => document.querySelector<HTMLElement>(".ca-consent");
const view = () => document.querySelector("output")!.textContent;
const boxes = () =>
	[...banner()!.querySelectorAll("[role=checkbox], input[type=checkbox]")].map(
		(b) => b.getAttribute("aria-checked") ?? String((b as HTMLInputElement).checked)
	);

beforeEach(() => localStorage.clear());

describe("ConsentBanner view (#2377)", () => {
	it("opens from the app on the saved categories, with focus, without touching consent", async () => {
		const consent = createConsent();
		consent.save({ analytics: true });
		let changes = 0;
		consent.subscribe(() => changes++);
		const { container } = render(Harness, { consent });
		expect(banner()).toBeNull();
		const opener = byRole(container, "button", { name: "Cookie preferences" });
		opener.focus();
		await click(opener);
		await until(() => document.activeElement === banner() || null);
		expect(boxes()).toEqual(["true", "true", "false"]);
		expect(await checkA11y(container)).toHaveNoViolations();
		expect(changes).toBe(0);
		await click(byRole(banner()!, "button", { name: "Save choices" }));
		expect(changes).toBe(1);
		expect(view()).toBe("closed");
		await until(() => document.activeElement === opener || null);
	});

	it("can be dismissed once decided: Close or Escape, back to the opener", async () => {
		const consent = createConsent();
		consent.reject();
		const { container } = render(Harness, { consent });
		const opener = byRole(container, "button", { name: "Cookie preferences" });
		for (const dismiss of [
			() => click(byRole(banner()!, "button", { name: "Close" })),
			() => press(banner()!, "Escape"),
		]) {
			opener.focus();
			await click(opener);
			await until(() => document.activeElement === banner() || null);
			await dismiss();
			expect(banner()).toBeNull();
			await until(() => document.activeElement === opener || null);
		}
		expect(consent.choices.analytics).toBe(false);
	});

	it("does not take focus or offer Close on the first visit", async () => {
		const { container } = render(Harness, { consent: createConsent() });
		await until(banner);
		expect(view()).toBe("choices");
		expect(document.activeElement).toBe(document.body);
		expect(queryByRole(container, "button", { name: "Close" })).toBeNull();
		await press(banner()!, "Escape");
		expect(banner()).not.toBeNull();
	});
});
