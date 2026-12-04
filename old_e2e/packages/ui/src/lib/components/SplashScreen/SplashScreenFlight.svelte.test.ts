/// <reference types="@vitest/browser-playwright" />
import { createRawSnippet, hydrate } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { SPLASH_SERVER_HTML } from "../../../../tests/splash-fixture";
import SplashScreen from "./SplashScreen.svelte";

const logo = createRawSnippet(() => ({
	render: () =>
		'<svg aria-hidden="true" width="64" height="48" style="display:block"><rect width="64" height="48"/></svg>',
}));
const splash = () => document.querySelector<HTMLElement>(".ca-splash");
const logoEl = () => document.querySelector<HTMLElement>(".ca-splash__logo");
const centre = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2];
const added: HTMLElement[] = [];

/** A `[data-ca-mark-target]` box at a fixed place (`hidden` renders it display:none). */
function target(left: number, top: number, hidden = false) {
	const el = document.createElement("div");
	el.setAttribute("data-ca-mark-target", "");
	el.style.cssText = `position:fixed;left:${left}px;top:${top}px;width:32px;height:24px;${hidden ? "display:none" : ""}`;
	document.body.append(el);
	added.push(el);
	return el;
}

/** The running animation of `el` that moves it (a transform), or of the root fade (opacity/background). */
const flight = (el: HTMLElement) =>
	el
		.getAnimations()
		.find((a) => JSON.stringify((a.effect as KeyframeEffect).getKeyframes()).includes("translate"));

afterEach(async () => {
	for (const el of added.splice(0)) el.remove();
	await cdp().send("Emulation.setEmulatedMedia", { features: [] });
	document.documentElement.removeAttribute("data-ca-seeded");
});

/** Renders a splash that is ready only after the first paint, so the leave starts from a rerender. */
async function start(props: Record<string, unknown>) {
	const screen = await render(SplashScreen, {
		props: { logo, ready: false, minDuration: 0, ...props },
	});
	await screen.rerender({ ready: true });
	return screen;
}

describe("SplashScreen flight", () => {
	it.each([
		[390, 844, 300, 40],
		[1440, 900, 60, 24],
	])("lands the logo centre on the target centre in 420ms at %ix%i", async (w, h, x, y) => {
		await page.viewport(w, h);
		const to = target(x, y);
		await start({ target: "[data-ca-mark-target]" });
		await expect.poll(() => logoEl() && flight(logoEl() as HTMLElement)).toBeTruthy();
		const anim = flight(logoEl() as HTMLElement) as Animation;
		expect((anim.effect as KeyframeEffect).getTiming().duration).toBe(420);
		expect((anim.effect as KeyframeEffect).getTiming().easing).toBe(
			"cubic-bezier(0.22, 0.9, 0.2, 1)"
		);
		anim.pause();
		anim.currentTime = 420;
		const [cx, cy] = centre((logoEl() as HTMLElement).getBoundingClientRect());
		const [tx, ty] = centre(to.getBoundingClientRect());
		expect(Math.abs(cx - tx)).toBeLessThanOrEqual(2);
		expect(Math.abs(cy - ty)).toBeLessThanOrEqual(2);
		anim.play();
		await expect.poll(splash).toBeNull();
	});

	it("flies to the first visible target when the first match is display:none", async () => {
		await page.viewport(1440, 900);
		target(900, 700, true);
		const visible = target(100, 50);
		await start({ target: "[data-ca-mark-target]" });
		await expect.poll(() => logoEl() && flight(logoEl() as HTMLElement)).toBeTruthy();
		const anim = flight(logoEl() as HTMLElement) as Animation;
		anim.pause();
		anim.currentTime = 420;
		const [cx, cy] = centre((logoEl() as HTMLElement).getBoundingClientRect());
		const [tx, ty] = centre(visible.getBoundingClientRect());
		expect([Math.round(cx), Math.round(cy)]).toEqual([Math.round(tx), Math.round(ty)]);
		anim.play();
		await expect.poll(splash).toBeNull();
	});

	it("fades for 180ms with no transform when no target is visible", async () => {
		target(900, 700, true);
		let done = 0;
		await start({ target: "[data-ca-mark-target]", ondone: () => done++ });
		await expect.poll(() => splash()?.getAnimations().length).toBeGreaterThan(0);
		const el = splash() as HTMLElement;
		const fade = el
			.getAnimations()
			.find((a) => (a.effect as KeyframeEffect).getTiming().duration === 180);
		expect(fade).toBeTruthy();
		expect(
			JSON.stringify(((fade as Animation).effect as KeyframeEffect).getKeyframes())
		).not.toContain("transform");
		expect(
			el
				.querySelector(".ca-splash__logo")
				?.getAnimations()
				.some(
					(a) =>
						a.effect &&
						JSON.stringify((a.effect as KeyframeEffect).getKeyframes()).includes("transform")
				)
		).toBe(false);
		await expect.poll(splash).toBeNull();
		expect(done).toBe(1);
	});

	it("fades, never flies, under reduced motion even with a visible target", async () => {
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		target(100, 50);
		await start({ target: "[data-ca-mark-target]" });
		await expect.poll(() => splash()?.getAnimations().length).toBeGreaterThan(0);
		const el = splash() as HTMLElement;
		expect(flight(logoEl() as HTMLElement)).toBeUndefined();
		expect(
			el.getAnimations().some((a) => (a.effect as KeyframeEffect).getTiming().duration === 180)
		).toBe(true);
		await expect.poll(splash).toBeNull();
	});

	it("waits for routeReady as well as ready", async () => {
		const screen = await render(SplashScreen, {
			logo,
			ready: true,
			routeReady: false,
			minDuration: 0,
		});
		await new Promise((r) => requestAnimationFrame(r));
		expect(splash()).not.toBeNull();
		await screen.rerender({ routeReady: true });
		await expect.poll(splash).toBeNull();
	});

	it("is a polite status region while it flies", async () => {
		await page.viewport(1440, 900);
		target(100, 50);
		const screen = await start({ target: "[data-ca-mark-target]" });
		await expect.poll(() => splash()?.getAttribute("data-leaving")).toBe("flight");
		expect(splash()?.getAttribute("role")).toBe("status");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await expect.poll(splash).toBeNull();
	});
});

describe("SplashScreen latch and seeded", () => {
	it("never comes back after it left, and ondone fires once", async () => {
		let done = 0;
		const screen = await start({ ondone: () => done++ });
		await expect.poll(splash).toBeNull();
		await screen.rerender({ ready: false, routeReady: false });
		await screen.rerender({ ready: true, routeReady: true });
		await screen.rerender({ ready: false });
		expect(splash()).toBeNull();
		expect(done).toBe(1);
	});

	it("is not rendered with seeded, and ondone fires at once", async () => {
		let done = 0;
		await render(SplashScreen, {
			props: { logo, ready: false, seeded: true, ondone: () => done++ },
		});
		expect(splash()).toBeNull();
		expect(done).toBe(1);
	});

	it("is not rendered with html[data-ca-seeded] and a target set", async () => {
		document.documentElement.setAttribute("data-ca-seeded", "");
		target(100, 50);
		let done = 0;
		await render(SplashScreen, {
			props: { logo, ready: false, target: "[data-ca-mark-target]", ondone: () => done++ },
		});
		await expect.poll(splash).toBeNull();
		expect(done).toBe(1);
	});

	it("keeps the server-rendered node when it hydrates (no remount)", async () => {
		const host = document.createElement("div");
		host.innerHTML = SPLASH_SERVER_HTML;
		document.body.append(host);
		added.push(host);
		const before = host.querySelector(".ca-splash");
		expect(before).not.toBeNull();
		hydrate(SplashScreen, { target: host, props: { logo, ready: false } });
		await new Promise((r) => requestAnimationFrame(r));
		expect(host.querySelector(".ca-splash")).toBe(before);
	});
});
