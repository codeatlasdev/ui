import { afterEach, describe, expect, it } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../../tests/settled";
import { detectPage, PAGE_DETECTORS, type PageLike } from "../../testing/detectors/page.js";
import { DETECTORS, detect } from "../../testing/detectors.js";
import Harness from "./AppListCards.test.svelte";

// #1632: the list recipe (AppList + SimpleTable responsive="cards") must come out of every detector the audit runs
// with nothing, at the phone widths and the tablet, in both schemes.

/** The slice of a Playwright `Page` the detectors drive, over Vitest browser mode (Chromium). */
const pw = (): PageLike => ({
	evaluate: (fn, arg) => Promise.resolve(fn(arg as never)),
	keyboard: {
		press: async (key) => {
			await userEvent.keyboard(`{${key}}`);
		},
	},
	setViewportSize: async ({ width, height }) => {
		await page.viewport(width, height);
	},
	emulateMedia: async ({ reducedMotion }) => {
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: reducedMotion ?? "" }],
		});
	},
});

afterEach(async () => {
	document.documentElement.classList.remove("dark");
	await cdp().send("Emulation.setEmulatedMedia", { features: [] });
	await page.viewport(414, 896);
});

// The audit's own set: every detector but the tap check and the 320 px reflow visit (it resizes the viewport).
const NO_TAP = DETECTORS.filter((d) => d !== "focus-after-tap");
const PAGE_ONLY = PAGE_DETECTORS.filter((d) => d !== "reflow" && d !== "part-override");
const audit = async () =>
	[
		...(await detect(window, { only: NO_TAP })),
		...(await detectPage(pw(), { only: PAGE_ONLY })),
	].map((f) => `${f.rule ?? f.detector}: ${f.message} (${f.selector})`);

describe("AppList cards recipe (#1632)", () => {
	for (const scheme of ["light", "dark"] as const)
		for (const width of [320, 360, 390, 768])
			it(`${scheme} ${width}px: clean`, async () => {
				document.documentElement.classList.toggle("dark", scheme === "dark");
				await page.viewport(width, 844);
				const screen = await render(Harness);
				await settled();
				const found = await audit();
				// The toolbar wraps instead of squeezing: the search field keeps a usable width and nothing leaves the toolbar.
				const bar = document.querySelector(".ca-app-list__toolbar") as HTMLElement;
				const field = bar.querySelector(".ca-search-field") as HTMLElement;
				const outside = [...bar.children].filter(
					(c) => c.getBoundingClientRect().right > bar.getBoundingClientRect().right + 0.5
				);
				const head = (document.querySelector("thead") as HTMLElement).getBoundingClientRect();
				const searchWidth = field.getBoundingClientRect().width;
				screen.unmount();
				expect(found).toEqual([]);
				expect(outside).toEqual([]);
				// Below 600px of table width the header row is a 1px clip box: no height, no width left in the card column.
				if (width < 600) expect([head.width, head.height]).toEqual([1, 1]);
				expect(searchWidth).toBeGreaterThanOrEqual(120);
			});

	it("still catches a deliberately wide custom element", async () => {
		await page.viewport(360, 844);
		const screen = await render(Harness, { wide: true });
		await settled();
		const found = await audit();
		screen.unmount();
		expect(found.join("\n")).toContain("gutter");
	});

	// The first paint of a server-rendered page has no caption yet: the browser adds them after hydration
	// (`headerLabels` of Table.svelte). That must not move a row (a value that wraps only beside its caption does:
	// that is what `data-label` in the markup is for).
	for (const width of [360, 390]) {
		it(`${width}px: late captions move no row`, async () => {
			await page.viewport(width, 844);
			const screen = await render(Harness, { labels: false, shortNames: true });
			await settled();
			const rows = () =>
				[...document.querySelectorAll("tbody tr")].map((r) => r.getBoundingClientRect().top);
			const labelled = rows();
			for (const td of document.querySelectorAll("tbody td")) td.removeAttribute("data-label");
			await settled();
			const bare = rows();
			screen.unmount();
			expect(bare).toEqual(labelled);
		});
	}

	// A phone: the search takes the whole row when it is alone on it (it keeps its desktop cap above 600px), and the
	// first card does not touch the toolbar divider whatever the header row is doing.
	for (const width of [320, 360, 390]) {
		it(`${width}px: a lone search fills the toolbar row`, async () => {
			await page.viewport(width, 844);
			const screen = await render(Harness, { filter: false });
			await settled();
			const bar = document.querySelector(".ca-app-list__toolbar") as HTMLElement;
			const pad = getComputedStyle(bar);
			const row =
				bar.clientWidth - Number.parseFloat(pad.paddingLeft) - Number.parseFloat(pad.paddingRight);
			const field = (bar.querySelector(".ca-search-field") as HTMLElement).getBoundingClientRect()
				.width;
			screen.unmount();
			expect(Math.abs(field - row)).toBeLessThanOrEqual(1);
		});

		it(`${width}px: the first card keeps a gap below the toolbar`, async () => {
			await page.viewport(width, 844);
			const screen = await render(Harness);
			await settled();
			const probe = document.body.appendChild(document.createElement("div"));
			probe.style.height = "var(--ca-space-3)";
			const gap = probe.getBoundingClientRect().height;
			probe.remove();
			const bar = (
				document.querySelector(".ca-app-list__toolbar") as HTMLElement
			).getBoundingClientRect();
			const card = (document.querySelector("tbody tr") as HTMLElement).getBoundingClientRect();
			screen.unmount();
			expect(gap).toBeGreaterThan(0);
			expect(card.top).toBeGreaterThanOrEqual(bar.bottom + gap - 0.5);
		});
	}
});
