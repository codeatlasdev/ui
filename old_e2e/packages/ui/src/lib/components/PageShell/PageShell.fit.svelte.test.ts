import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import Host from "./PageShellFit.test.svelte";

// #1347: `fit` makes the page a composed screen: its body fills the visible height so a region with
// `flex: 1` takes the rest, nothing scrolls when it fits, and taller content grows and scrolls (never clipped).
describe("PageShell fit (#1347)", () => {
	afterEach(async () => {
		await page.viewport(1280, 720);
	});
	const parts = (c: Element) => ({
		shell: c.querySelector(".ca-page-shell") as HTMLElement,
		region: c.querySelector("[data-testid=region]") as HTMLElement,
	});

	for (const h of [640, 720, 768]) {
		it(`at 1280x${h} the region fills the screen and nothing scrolls`, async () => {
			await page.viewport(1280, h);
			const screen = await render(Host, { fit: true });
			await settled();
			const { shell, region } = parts(screen.container);
			const pad = Number.parseFloat(getComputedStyle(shell).paddingBottom);
			expect(Math.abs(region.getBoundingClientRect().bottom - (h - pad))).toBeLessThan(1.5);
			expect(shell.scrollHeight).toBeLessThanOrEqual(shell.clientHeight);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		});
	}

	it("without fit the region keeps its content height", async () => {
		await page.viewport(1280, 720);
		const screen = await render(Host, {});
		await settled();
		const { region } = parts(screen.container);
		expect(region.getBoundingClientRect().height).toBeLessThan(100);
	});

	it("taller content grows and scrolls, nothing is clipped", async () => {
		await page.viewport(390, 640);
		const screen = await render(Host, { fit: true, tall: true });
		await settled();
		const { shell, region } = parts(screen.container);
		expect(shell.scrollHeight).toBeGreaterThan(shell.clientHeight);
		expect(region.getBoundingClientRect().height).toBeGreaterThanOrEqual(2000);
		shell.scrollTop = shell.scrollHeight;
		await settled();
		expect(region.getBoundingClientRect().bottom).toBeLessThanOrEqual(640);
	});

	it("in window scroll the floor is --ca-screen-h: the screen minus the shell's bars", async () => {
		await page.viewport(390, 844);
		const screen = await render(Host, { fit: true, flow: true });
		await settled();
		const { shell, region } = parts(screen.container);
		expect(Math.round(shell.getBoundingClientRect().height)).toBe(844 - 56 - 64);
		expect(region.getBoundingClientRect().height).toBeGreaterThan(300);
	});
});
