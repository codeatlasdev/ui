import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./MobileHeaderTitle.test.svelte";

// #1680: a long title wraps in its own column and ends where the trailing actions start.
describe("MobileHeader title and actions", () => {
	for (const title of [
		"Inbox",
		"Quarterly reconciliation for the northern warehouse cooperative and its partners",
	])
		it(`${title.length > 10 ? "a long" : "a short"} title never runs under the actions`, async () => {
			await page.viewport(...VIEWPORTS.mobile);
			const screen = await render(Harness, { title });
			const t = screen.container.querySelector(".ca-mobile-header__title") as HTMLElement;
			const range = document.createRange();
			range.selectNodeContents(t);
			const text = range.getBoundingClientRect();
			const actions = [
				...screen.container.querySelectorAll<HTMLElement>(".ca-mobile-header__trailing button"),
			];
			expect(actions).toHaveLength(2);
			for (const a of actions) {
				const r = a.getBoundingClientRect();
				expect(r.width).toBeGreaterThanOrEqual(32);
				expect(text.right).toBeLessThanOrEqual(r.left + 0.5);
				expect(r.right).toBeLessThanOrEqual(window.innerWidth);
			}
		});
});
