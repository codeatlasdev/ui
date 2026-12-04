import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import Harness from "./StageTileHarness.test.svelte";

// #668: one participant's tile.
const tile = (c: HTMLElement) => q<HTMLElement>(c, ".ca-stage-tile");
const ring = (c: HTMLElement) => q<HTMLElement>(c, ".ca-stage-tile__ring");

describe("StageTile (#668)", () => {
	it("is a group named with the person and each state, and passes axe", async () => {
		const screen = await render(Harness, { name: "Ana", speaking: true, muted: true });
		await expect
			.element(screen.getByRole("group", { name: "Ana, speaking, microphone off" }))
			.toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("names deafened and live states in order", async () => {
		const screen = await render(Harness, { name: "Rui", deafened: true, live: true });
		await expect
			.element(screen.getByRole("group", { name: "Rui, deafened, live screen share" }))
			.toBeVisible();
		await expect.element(screen.getByText("LIVE")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("shows the speaking ring only while speaking", async () => {
		const on = await render(Harness, { speaking: true });
		expect(tile(on.container).hasAttribute("data-speaking")).toBe(true);
		await expect.poll(() => getComputedStyle(ring(on.container)).opacity).toBe("1");
		const off = await render(Harness, { speaking: false });
		expect(tile(off.container).hasAttribute("data-speaking")).toBe(false);
		await expect.poll(() => getComputedStyle(ring(off.container)).opacity).toBe("0");
	});

	it("animates only opacity or transform", async () => {
		const screen = await render(Harness, { speaking: true });
		const props = getComputedStyle(ring(screen.container))
			.transitionProperty.split(",")
			.map((p) => p.trim());
		expect(props.length).toBeGreaterThan(0);
		for (const p of props) expect(["opacity", "transform"]).toContain(p);
	});

	it("uses no backdrop-filter anywhere inside", async () => {
		const screen = await render(Harness, {
			speaking: true,
			muted: true,
			live: true,
			onfullscreen: () => {},
			onpip: () => {},
		});
		for (const el of Array.from(tile(screen.container).querySelectorAll("*")).concat(
			tile(screen.container)
		)) {
			const s = getComputedStyle(el);
			expect(s.backdropFilter === "none" || s.backdropFilter === "").toBe(true);
		}
	});

	it("shows the media while video is on and the fallback while it is off", async () => {
		const on = await render(Harness, { name: "Ana", video: true });
		expect(on.container.querySelector("video")).not.toBeNull();
		const off = await render(Harness, { name: "Ana Lima", video: false });
		expect(off.container.querySelector("video")).toBeNull();
		await expect.element(off.getByText("AL")).toBeVisible();
		expect(await checkA11y(off.container)).toHaveNoViolations();
	});

	it("offers full screen and picture-in-picture only when given a handler", async () => {
		const none = await render(Harness, {});
		expect(none.container.querySelector(".ca-stage-tile__btn")).toBeNull();
		const onfullscreen = vi.fn();
		const onpip = vi.fn();
		const screen = await render(Harness, { onfullscreen, onpip });
		const root = tile(screen.container);
		await userEvent.hover(root);
		await screen.getByRole("button", { name: "Full screen" }).click();
		expect(onfullscreen).toHaveBeenCalledWith(root);
		await screen.getByRole("button", { name: "Picture in picture" }).click();
		expect(onpip).toHaveBeenCalledWith(root.querySelector("video"));
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("hides the buttons from keyboard and pointer until hover or focus", async () => {
		const screen = await render(Harness, { onfullscreen: () => {} });
		const actions = q<HTMLElement>(screen.container, ".ca-stage-tile__actions");
		expect(getComputedStyle(actions).visibility).toBe("hidden");
		(tile(screen.container) as HTMLElement).focus();
		await expect.poll(() => getComputedStyle(actions).visibility).toBe("visible");
	});

	it("announces a speaker politely, at most once per window", async () => {
		let now = 10_000;
		const spy = vi.spyOn(performance, "now").mockImplementation(() => now);
		try {
			const region = () =>
				document.querySelector('[data-ca-announcer="polite"]')?.textContent ?? "";
			const screen = await render(Harness, {
				name: "Ana",
				speaking: false,
				announceSpeaking: true,
			});
			await screen.rerender({ name: "Ana", speaking: true, announceSpeaking: true });
			await expect.poll(region).toBe("Ana is speaking");
			await screen.rerender({ name: "Ana", speaking: false, announceSpeaking: true });
			now += 500;
			(document.querySelector('[data-ca-announcer="polite"]') as HTMLElement).textContent = "";
			await screen.rerender({ name: "Ana", speaking: true, announceSpeaking: true });
			await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
			expect(region()).toBe("");
			await screen.rerender({ name: "Ana", speaking: false, announceSpeaking: true });
			now += 5000;
			await screen.rerender({ name: "Ana", speaking: true, announceSpeaking: true });
			await expect.poll(region).toBe("Ana is speaking");
		} finally {
			spy.mockRestore();
		}
	});

	it("does not announce unless asked", async () => {
		const screen = await render(Harness, { name: "Zed", speaking: false });
		await screen.rerender({ name: "Zed", speaking: true });
		await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
		expect(document.querySelector('[data-ca-announcer="polite"]')?.textContent ?? "").not.toContain(
			"Zed"
		);
	});
});
