import { afterEach, describe, expect, it, vi } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { reducedMotion } from "../stores/reduced-motion.svelte";

// `$app/state` only exists inside a SvelteKit app: a reactive stand-in the test can drive.
const nav = vi.hoisted(() => ({
	state: { from: null as unknown, to: null as unknown, type: null as string | null },
}));
vi.mock("$app/state", async () => {
	const { proxyState } = await import("../../../tests/nav-state.svelte");
	nav.state = proxyState;
	return { navigating: proxyState, page: { url: new URL("http://localhost/") } };
});

const { default: NavigationProgress } = await import("./navigation-progress.svelte");
const { pendingLink } = await import("./pending-link.svelte.js");

const start = (href: string) => {
	nav.state.from = { url: new URL("http://localhost/") };
	nav.state.to = { url: new URL(href, "http://localhost/") };
	nav.state.type = "link";
};
const end = () => {
	nav.state.from = nav.state.to = nav.state.type = null;
};
const bar = () => document.querySelector<HTMLElement>("[data-ca-nav-progress]");

afterEach(async () => {
	vi.useRealTimers();
	end();
	await cdp().send("Emulation.setEmulatedMedia", { features: [] });
	reducedMotion.init();
});

describe("NavigationProgress", () => {
	it("perf low: the bar stops sliding (it animates inset-inline-start) and stays a full bar", async () => {
		await render(NavigationProgress, { props: { delay: 20 } });
		start("/slow");
		await expect.poll(() => bar()?.hidden).toBe(false);
		const fill = document.querySelector<HTMLElement>(".ca-nav-progress__bar") as HTMLElement;
		expect(getComputedStyle(fill).animationName).not.toBe("none");
		document.documentElement.setAttribute("data-ca-perf", "low");
		try {
			expect(getComputedStyle(fill).animationName).toBe("none");
			expect(getComputedStyle(fill).insetInlineStart).toBe("0px");
		} finally {
			document.documentElement.removeAttribute("data-ca-perf");
		}
	});

	it("stays hidden for a navigation that ends before `delay`", async () => {
		// The bar appears from a plain setTimeout(delay): a fake clock installed BEFORE render owns it, so
		// the navigation ends at exactly 119 of 120 ms whatever the load, and the bar must never show.
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		await render(NavigationProgress, { props: { delay: 120 } });
		start("/slow");
		await vi.advanceTimersByTimeAsync(119);
		expect(bar()?.hidden).toBe(true);
		end();
		await vi.advanceTimersByTimeAsync(1000);
		expect(bar()?.hidden).toBe(true);
		expect(document.documentElement.hasAttribute("data-ca-navigating")).toBe(false);
	});

	it("shows an indeterminate progressbar while navigating, then hides", async () => {
		const screen = await render(NavigationProgress, {
			props: { delay: 20, label: "Loading page" },
		});
		start("/slow");
		await expect.poll(() => bar()?.hidden).toBe(false);
		const pb = screen.container.querySelector("[role=progressbar]") as HTMLElement;
		expect(pb.getAttribute("aria-label")).toBe("Loading page");
		expect(pb.hasAttribute("aria-valuenow")).toBe(false);
		expect(document.documentElement.hasAttribute("data-ca-navigating")).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		end();
		await expect.poll(() => bar()?.hidden).toBe(true);
		expect(document.documentElement.hasAttribute("data-ca-navigating")).toBe(false);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

// Determinate mode runs on plain timers: the fake clock is installed BEFORE render so it owns every one.
const fake = () =>
	vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
const phase = () => bar()?.dataset.phase;
const value = () =>
	Number(document.querySelector("[role=progressbar]")?.getAttribute("aria-valuenow"));
const props = {
	mode: "determinate",
	delayMs: 120,
	trickleMs: 180,
	holdMs: 160,
	fadeMs: 300,
} as const;

describe("NavigationProgress determinate", () => {
	it("shows nothing for a navigation shorter than delayMs", async () => {
		fake();
		await render(NavigationProgress, { props });
		start("/fast");
		await vi.advanceTimersByTimeAsync(100);
		expect(bar()?.hidden).toBe(true);
		end();
		await vi.advanceTimersByTimeAsync(2000);
		expect(bar()?.hidden).toBe(true);
		expect(phase()).toBe("idle");
		expect(document.documentElement.hasAttribute("data-ca-navigating")).toBe(false);
	});

	it("trickles upward but never passes 94 while the navigation is pending", async () => {
		fake();
		const screen = await render(NavigationProgress, { props });
		start("/slow");
		await vi.advanceTimersByTimeAsync(120);
		expect(bar()?.hidden).toBe(false);
		expect(phase()).toBe("trickle");
		const pb = screen.container.querySelector("[role=progressbar]") as HTMLElement;
		expect(pb.getAttribute("aria-valuemin")).toBe("0");
		expect(pb.getAttribute("aria-valuemax")).toBe("100");
		const first = value();
		expect(first).toBeGreaterThan(0);
		expect(document.documentElement.hasAttribute("data-ca-navigating")).toBe(true);
		let last = first;
		for (let i = 0; i < 60; i++) {
			await vi.advanceTimersByTimeAsync(180);
			expect(value()).toBeGreaterThanOrEqual(last);
			expect(value()).toBeLessThanOrEqual(94);
			last = value();
		}
		expect(last).toBeGreaterThan(90);
		expect(phase()).toBe("trickle");
	});

	it("completes to 100, holds holdMs, fades fadeMs, then hides", async () => {
		fake();
		await render(NavigationProgress, { props });
		start("/slow");
		await vi.advanceTimersByTimeAsync(120 + 180 * 3);
		expect(phase()).toBe("trickle");
		end();
		await vi.advanceTimersByTimeAsync(0);
		expect(phase()).toBe("done");
		expect(value()).toBe(100);
		expect(document.documentElement.hasAttribute("data-ca-navigating")).toBe(false);
		await vi.advanceTimersByTimeAsync(159);
		expect(phase()).toBe("done");
		await vi.advanceTimersByTimeAsync(1);
		expect(phase()).toBe("fade");
		expect(bar()?.hidden).toBe(false);
		await vi.advanceTimersByTimeAsync(299);
		expect(phase()).toBe("fade");
		await vi.advanceTimersByTimeAsync(1);
		expect(phase()).toBe("idle");
		expect(bar()?.hidden).toBe(true);
	});

	it("has no a11y violations while trickling and while fading", async () => {
		// axe awaits real timers: drive the phase on the fake clock, then hand the clock back.
		fake();
		const screen = await render(NavigationProgress, { props });
		start("/slow");
		await vi.advanceTimersByTimeAsync(300);
		vi.useRealTimers();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		fake();
		end();
		await vi.advanceTimersByTimeAsync(160);
		expect(phase()).toBe("fade");
		vi.useRealTimers();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a new navigation during the fade starts over instead of resuming", async () => {
		fake();
		await render(NavigationProgress, { props });
		start("/a");
		await vi.advanceTimersByTimeAsync(300);
		end();
		await vi.advanceTimersByTimeAsync(200);
		expect(phase()).toBe("fade");
		start("/b");
		await vi.advanceTimersByTimeAsync(0);
		expect(phase()).toBe("idle");
		await vi.advanceTimersByTimeAsync(120);
		expect(phase()).toBe("trickle");
		expect(value()).toBeLessThan(50);
	});

	it("under reduced motion there is no fade and no width transition", async () => {
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		reducedMotion.init();
		fake();
		await render(NavigationProgress, { props });
		start("/slow");
		await vi.advanceTimersByTimeAsync(120);
		const fill = document.querySelector<HTMLElement>(".ca-nav-progress__bar") as HTMLElement;
		expect(getComputedStyle(fill).transitionDuration).toBe("0s");
		end();
		await vi.advanceTimersByTimeAsync(0);
		expect(phase()).toBe("done");
		await vi.advanceTimersByTimeAsync(160);
		expect(phase()).toBe("idle");
		expect(bar()?.hidden).toBe(true);
	});
});

describe("pendingLink", () => {
	it("marks only the link being navigated to with data-pending", async () => {
		const a = document.createElement("a");
		a.href = "/billing";
		const b = document.createElement("a");
		b.href = "/team";
		document.body.append(a, b);
		// Attachments run inside an effect: `$effect.root` stands in for the component.
		const mount = (n: HTMLAnchorElement) =>
			$effect.root(() => {
				pendingLink()(n);
			});
		const offA = mount(a);
		const offB = mount(b);
		start("/billing?tab=1");
		await expect.poll(() => a.hasAttribute("data-pending")).toBe(true);
		expect(b.hasAttribute("data-pending")).toBe(false);
		expect(a.getAttribute("aria-busy")).toBe("true");
		end();
		await expect.poll(() => a.hasAttribute("data-pending")).toBe(false);
		expect(a.hasAttribute("aria-busy")).toBe(false);
		offA();
		offB();
		a.remove();
		b.remove();
	});
});
