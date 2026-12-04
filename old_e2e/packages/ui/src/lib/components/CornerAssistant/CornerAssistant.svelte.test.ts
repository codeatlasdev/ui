import { afterEach, describe, expect, it, vi } from "vitest";
import { cdp, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { setLocale } from "../../i18n/index.js";
import Harness from "./CornerAssistant.test.svelte";

const reduce = () =>
	cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "reduce" }],
	});
afterEach(async () => {
	await cdp().send("Emulation.setEmulatedMedia", { features: [] });
	setLocale("en");
});

const root = (c: HTMLElement) => q(c, ".ca-corner");
const centre = (el: Element) => {
	const r = el.getBoundingClientRect();
	return r.left + r.width / 2;
};

describe("CornerAssistant (#1225)", () => {
	it("draws the character snippet and a bubble that is a status region", async () => {
		const screen = await render(Harness, {});
		await expect.element(screen.getByTestId("character")).toBeVisible();
		const bubble = screen.getByRole("status");
		await expect.element(bubble).toHaveTextContent("Need a hand?");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("hides the character from assistive tech, it is decoration", async () => {
		const screen = await render(Harness, {});
		expect(q(screen.container, ".ca-corner__character").getAttribute("aria-hidden")).toBe("true");
	});

	it("takes the right corner by default and the left one on request", async () => {
		const auto = await render(Harness, {});
		expect(root(auto.container).dataset.side).toBe("right");
		expect(centre(root(auto.container))).toBeGreaterThan(window.innerWidth / 2);
		auto.unmount();
		const left = await render(Harness, { side: "left" });
		expect(root(left.container).dataset.side).toBe("left");
		expect(centre(root(left.container))).toBeLessThan(window.innerWidth / 2);
	});

	it("side auto leaves the right corner to useFabSlot and returns when it is freed", async () => {
		const screen = await render(Harness, { fab: "right" });
		await expect.poll(() => root(screen.container).dataset.side).toBe("left");
		expect(centre(root(screen.container))).toBeLessThan(window.innerWidth / 2);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("an explicit side ignores the FAB claim", async () => {
		const screen = await render(Harness, { fab: "right", side: "right" });
		await Promise.resolve();
		expect(root(screen.container).dataset.side).toBe("right");
	});

	it("Esc dismisses the bubble, keeps the character and calls onclose", async () => {
		const onclose = vi.fn();
		const screen = await render(Harness, { onclose });
		await userEvent.keyboard("{Escape}");
		await expect.element(screen.getByRole("status")).not.toHaveTextContent("Need a hand?");
		await expect.element(screen.getByTestId("character")).toBeVisible();
		expect(onclose).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Esc already handled elsewhere does not dismiss it", async () => {
		const screen = await render(Harness, {});
		const stop = (e: Event) => e.preventDefault();
		window.addEventListener("keydown", stop, true);
		await userEvent.keyboard("{Escape}");
		window.removeEventListener("keydown", stop, true);
		await expect.element(screen.getByRole("status")).toHaveTextContent("Need a hand?");
	});

	it("the close button dismisses it and has a name in the page language", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness, {});
		await screen.getByRole("button", { name: "Dispensar" }).click();
		await expect.element(screen.getByRole("status")).not.toHaveTextContent("Need a hand?");
	});

	it("walks while motion is allowed", async () => {
		const screen = await render(Harness, {});
		const c = q(screen.container, ".ca-corner__character");
		expect(c.dataset.walking).toBe("");
		expect(getComputedStyle(c).animationName).toBe("ca-corner-walk");
	});

	it("walk={false} stands still", async () => {
		const screen = await render(Harness, { walk: false });
		const c = q(screen.container, ".ca-corner__character");
		expect(c.dataset.walking).toBeUndefined();
		expect(getComputedStyle(c).animationName).toBe("none");
	});

	it("reduced motion: the character does not walk and the bubble has no animation", async () => {
		await reduce();
		const screen = await render(Harness, {});
		const c = q(screen.container, ".ca-corner__character");
		expect(getComputedStyle(c).animationName).toBe("none");
		const bubble = q(screen.container, ".ca-corner__bubble");
		expect(getComputedStyle(bubble).animationName).toBe("none");
		expect(getComputedStyle(bubble).transitionDuration).toBe("0s");
		await expect.element(screen.getByRole("status")).toHaveTextContent("Need a hand?");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("never takes a tap outside the character and the bubble", async () => {
		const screen = await render(Harness, {});
		expect(getComputedStyle(root(screen.container)).pointerEvents).toBe("none");
	});
});
