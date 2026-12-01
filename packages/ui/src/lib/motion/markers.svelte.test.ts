import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { VIEWPORTS } from "../../../tests/viewports";
import Shell from "../components/AppShell/AppShellRailNav.test.svelte";
import { slideMarkers } from "./index.js";
import Tabs from "./MarkersTabs.test.svelte";
import { frames, reduce } from "./motion-test-utils.js";

// #1098: the active marker of the rail, the panel, the bottom bar and Tabs slides to the new item
// instead of jumping; reduced motion and an app that never opted in keep the jump.
let off: (() => void) | undefined;
beforeEach(() => {
	off = slideMarkers();
});
afterEach(async () => {
	off?.();
	await reduce(false);
});

const ghost = (kind = "marker") => document.querySelector<HTMLElement>(`[data-ca-ghost="${kind}"]`);
const pip = (sel: string) => document.querySelector<HTMLElement>(sel);
const move = (el: Element | null) => el?.getAnimations()[0]?.effect as KeyframeEffect | undefined;
/**
 * The next ghost of `kind` added to the page, caught the moment it is inserted (its animation starts in the same
 * task). A ghost lives for 120 ms: under load a 50 ms poll missed it, or found the previous one, already finished
 * but not yet removed (#1560). Start it before the change that makes one.
 */
const landed = (kind = "marker") => {
	const { promise, resolve } = Promise.withResolvers<HTMLElement>();
	const mo = new MutationObserver((records) => {
		for (const r of records)
			for (const n of r.addedNodes)
				if (n instanceof HTMLElement && n.dataset.caGhost === kind) {
					mo.disconnect();
					resolve(n);
					return;
				}
	});
	mo.observe(document.body, { childList: true, subtree: true });
	return promise;
};

describe("slideMarkers: rail pip (#1098)", () => {
	it("the pip of the old module glides to the new one", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Shell, { pathname: "/inbox/all" });
		const from = pip(".ca-rail__pip")?.getBoundingClientRect() as DOMRect;
		const caught = landed();
		await screen.rerender({ pathname: "/map/live" });
		const g = await caught;
		const to = pip(".ca-rail__pip")?.getBoundingClientRect() as DOMRect;
		const t = move(g)?.getKeyframes()[0]?.translate as string;
		expect(Number.parseFloat(t.split(" ")[1] as string)).toBeCloseTo(from.top - to.top, 0);
		// The real pip waits (invisible) while the ghost travels, then shows.
		expect(pip(".ca-rail__pip")?.style.visibility).toBe("hidden");
		await expect.poll(() => ghost()).toBeNull();
		expect(pip(".ca-rail__pip")?.style.visibility).toBe("");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("with reduced motion the pip jumps", async () => {
		await reduce(true);
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Shell, { pathname: "/inbox/all" });
		await screen.rerender({ pathname: "/map/live" });
		await frames();
		expect(ghost()).toBeNull();
		expect(pip(".ca-rail__pip")?.style.visibility).toBe("");
	});

	it("without slideMarkers nothing is added", async () => {
		off?.();
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Shell, { pathname: "/inbox/all" });
		await screen.rerender({ pathname: "/map/live" });
		await frames();
		expect(ghost()).toBeNull();
	});
});

describe("slideMarkers: panel (#1098)", () => {
	it("the pip glides between two items of the same module", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Shell, { pathname: "/inbox/all" });
		const from = pip(".ca-nav-item__pip")?.getBoundingClientRect() as DOMRect;
		const caught = landed();
		await screen.rerender({ pathname: "/inbox/sent" });
		const g = await caught;
		const to = pip(".ca-nav-item__pip")?.getBoundingClientRect() as DOMRect;
		const t = move(g)?.getKeyframes()[0]?.translate as string;
		expect(Number.parseFloat(t.split(" ")[1] as string)).toBeCloseTo(from.top - to.top, 0);
		// Same module: the list stays, nothing swaps.
		expect(ghost("panel")).toBeNull();
	});

	it("a module switch swaps the content: old out and new in by 8 px within 120 ms", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Shell, { pathname: "/inbox/all" });
		const caught = landed("panel");
		await screen.rerender({ pathname: "/map/live" });
		const g = await caught;
		const out = move(g);
		const enter = move(document.querySelector(".ca-panel__nav"));
		expect(out?.getTiming().duration).toBeLessThanOrEqual(120);
		expect(enter?.getTiming().duration).toBeLessThanOrEqual(120);
		// Going down the rail: the old content leaves upward, the new one comes up from below.
		expect(out?.getKeyframes()[1]?.translate).toBe("0px -8px");
		expect(enter?.getKeyframes()[0]?.translate).toBe("0px 8px");
		// The ghost is a picture of the old list: not in the tab order, not announced.
		expect(g.getAttribute("aria-hidden")).toBe("true");
		expect(g.hasAttribute("inert")).toBe(true);
		await expect.poll(() => ghost("panel")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("going up the rail the direction flips", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Shell, { pathname: "/map/live" });
		const caught = landed("panel");
		await screen.rerender({ pathname: "/inbox/all" });
		await caught;
		expect(move(document.querySelector(".ca-panel__nav"))?.getKeyframes()[0]?.translate).toBe(
			"0px -8px"
		);
	});
});

describe("slideMarkers: bottom bar (#1098)", () => {
	const bar = () => document.querySelector(".ca-bottom-nav") as HTMLElement;
	// `translate` computes to a percentage of the bar's own width; as px it is where the bar sits.
	const slide = () => {
		const c = getComputedStyle(bar(), "::before");
		return (Number.parseFloat(c.translate) / 100) * Number.parseFloat(c.width);
	};

	it("the indicator is off until slideMarkers runs", async () => {
		off?.();
		await page.viewport(...VIEWPORTS.mobile);
		await render(Shell, { pathname: "/inbox/all" });
		expect(getComputedStyle(bar(), "::before").content).toBe("none");
	});

	it("the indicator slides under the new tab, one column per step", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Shell, { pathname: "/inbox/all" });
		await expect.poll(() => getComputedStyle(bar(), "::before").content).not.toBe("none");
		const tab = (i: number) =>
			(bar().querySelectorAll(".ca-bottom-nav__btn")[i] as HTMLElement).getBoundingClientRect()
				.left;
		const left = () => bar().getBoundingClientRect().left;
		expect(slide()).toBeCloseTo(tab(0) - left(), 0);
		// Moving: a transition runs on the pseudo-element. Recorded as it starts: under load the rerender's await
		// outlasted the transition, and a look at `getAnimations()` afterwards found it already over (#1560).
		let ran = false;
		bar().addEventListener("transitionrun", (e) => {
			if (e.pseudoElement === "::before") ran = true;
		});
		await screen.rerender({ pathname: "/people/all" });
		await expect.poll(() => ran).toBe(true);
		await expect.poll(() => slide()).toBeCloseTo(tab(2) - left(), 0);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("reduced motion moves it without a transition", async () => {
		await reduce(true);
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Shell, { pathname: "/inbox/all" });
		await screen.rerender({ pathname: "/people/all" });
		await frames();
		expect(
			document
				.getAnimations()
				.some((a) => (a.effect as KeyframeEffect).pseudoElement === "::before")
		).toBe(false);
		const tab2 = (
			bar().querySelectorAll(".ca-bottom-nav__btn")[2] as HTMLElement
		).getBoundingClientRect();
		expect(slide()).toBeCloseTo(tab2.left - bar().getBoundingClientRect().left, 0);
	});
});

describe("slideMarkers: Tabs (#1098)", () => {
	const marker = () => document.querySelector<HTMLElement>(".ca-tabs-trigger__marker");
	const trigger = () =>
		document.querySelector(".ca-tabs-trigger[data-state='active']") as HTMLElement;

	it("the pill is one marker that moves and resizes to the chosen tab", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Tabs);
		const first = trigger().getBoundingClientRect();
		await screen.getByRole("tab", { name: "A much longer tab" }).click();
		const to = trigger().getBoundingClientRect();
		const fx = move(marker());
		expect(fx).toBeDefined();
		const k = fx?.getKeyframes() ?? [];
		expect(Number.parseFloat(k[0]?.width as string)).toBeCloseTo(first.width, 0);
		expect(Number.parseFloat(k[1]?.width as string)).toBeCloseTo(to.width, 0);
		expect(Number.parseFloat(String(k[0]?.translate).split(" ")[0] as string)).toBeCloseTo(
			first.left - to.left,
			0
		);
		expect(to.width).toBeGreaterThan(first.width);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("is hidden, and the trigger paints itself, when slideMarkers never ran", async () => {
		off?.();
		await page.viewport(...VIEWPORTS.desktop);
		await render(Tabs);
		expect(getComputedStyle(marker() as HTMLElement).display).toBe("none");
		const active = document.querySelector(".ca-tabs-trigger[data-state='active']") as HTMLElement;
		expect(getComputedStyle(active).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
	});

	it("the line variant slides its underline", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Tabs, { variant: "line" });
		await screen.getByRole("tab", { name: "A much longer tab" }).click();
		expect(move(marker())).toBeDefined();
	});

	it("reduced motion: the marker jumps", async () => {
		await reduce(true);
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Tabs);
		await screen.getByRole("tab", { name: "A much longer tab" }).click();
		await frames();
		expect(move(marker())).toBeUndefined();
	});
});
