import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { reduceMotion, resetMedia } from "../../../../tests/media";
import { setLocale } from "../../i18n/index.js";
import Reasoning from "./Reasoning.svelte";

const text = (s: string) => createRawSnippet(() => ({ render: () => `<p>${s}</p>` }));
const trigger = (c: HTMLElement) => q<HTMLButtonElement>(c, "button.ca-collapsible__trigger");

afterEach(async () => {
	vi.useRealTimers();
	setLocale("en");
	await resetMedia();
});

describe("Reasoning", () => {
	it("says Thinking… while it streams, with the text open", async () => {
		const screen = await render(Reasoning, { streaming: true, children: text("step one") });
		await expect.element(screen.getByRole("button", { name: "Thinking…" })).toBeVisible();
		await expect.element(screen.getByText("step one")).toBeVisible();
		expect(trigger(screen.container).getAttribute("aria-expanded")).toBe("true");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("speaks on the transition, not on every chunk", async () => {
		const screen = await render(Reasoning, { streaming: true, children: text("a") });
		const region = q(screen.container, '[role="status"]');
		expect(region.textContent?.trim()).toBe("Thinking…");
		let mutations = 0;
		const watch = new MutationObserver((m) => (mutations += m.length));
		watch.observe(region, { childList: true, characterData: true, subtree: true });
		await screen.rerender({ children: text("a b") });
		await screen.rerender({ children: text("a b c") });
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		watch.disconnect();
		expect(mutations).toBe(0);
		expect(region.getAttribute("aria-live")).toBe("polite");
	});

	it("ends as 'Thought for N s' and folds within 400 ms, focus kept", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const screen = await render(Reasoning, { streaming: true, children: text("step") });
		trigger(screen.container).focus();
		await screen.rerender({ streaming: false, durationMs: 3400 });
		await expect.element(screen.getByRole("button", { name: "Thought for 3 s" })).toBeVisible();
		expect(q(screen.container, '[role="status"]').textContent?.trim()).toBe("Thought for 3 s");
		await vi.advanceTimersByTimeAsync(399);
		expect(trigger(screen.container).getAttribute("aria-expanded")).toBe("true");
		await vi.advanceTimersByTimeAsync(1);
		expect(trigger(screen.container).getAttribute("aria-expanded")).toBe("false");
		expect(document.activeElement).toBe(trigger(screen.container));
	});

	it("under a second reads 'less than 1 s'", async () => {
		const screen = await render(Reasoning, { durationMs: 300, children: text("x") });
		await expect
			.element(screen.getByRole("button", { name: "Thought for less than 1 s" }))
			.toBeVisible();
	});

	it("speaks Portuguese", async () => {
		setLocale("pt-BR");
		const screen = await render(Reasoning, { durationMs: 2000, children: text("x") });
		await expect.element(screen.getByRole("button", { name: "Pensou por 2 s" })).toBeVisible();
	});

	it("the shimmer stops under reduced motion", async () => {
		const screen = await render(Reasoning, { streaming: true, children: text("x") });
		const anim = () =>
			getComputedStyle(q(screen.container, ".ca-reasoning__shimmer")).animationName;
		expect(anim()).not.toBe("none");
		await reduceMotion();
		await vi.waitFor(() => expect(anim()).toBe("none"));
	});
});
