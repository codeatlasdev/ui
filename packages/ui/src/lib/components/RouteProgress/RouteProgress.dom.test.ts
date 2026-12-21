import { describe, expect, it } from "bun:test";
import { checkA11y, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import RouteProgress from "./RouteProgress.svelte";

// #1885: the navigation bar without SvelteKit: the app's router says when a navigation is pending.
describe("RouteProgress (#1885)", () => {
	it("shows after the delay while pending, marks <html>, and leaves when it ends", async () => {
		const { container, rerender } = render(RouteProgress, { pending: false, delay: 0 });
		const bar = container.querySelector<HTMLElement>(".ca-nav-progress")!;
		expect(bar.hidden).toBe(true);
		await rerender({ pending: true });
		await until(() => !bar.hidden);
		expect(document.documentElement.hasAttribute("data-ca-navigating")).toBe(true);
		expect(await checkA11y(container)).toHaveNoViolations();
		await rerender({ pending: false });
		expect(bar.hidden).toBe(true);
		expect(document.documentElement.hasAttribute("data-ca-navigating")).toBe(false);
	});
});
