import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { colorScheme } from "../stores/color-scheme.svelte.js";
import RestHandlers from "./RestHandlers.test.svelte";

// #1066: a component that owns an event handler on its root composes the caller's with its own. The caller's
// runs and the component still does its job, so the attribute the type accepts is never silently dropped.
afterEach(() => {
	localStorage.removeItem("ca-scheme");
	colorScheme.setPreference("light");
});

describe("rest handlers compose with the component's own (#1066)", () => {
	it("ThemeToggle: the caller's onclick runs and the scheme still flips", async () => {
		colorScheme.setPreference("light");
		const spy = vi.fn();
		const screen = await render(RestHandlers, { props: { which: "ThemeToggle", spy } });
		await screen.getByRole("button").click();
		expect(spy).toHaveBeenCalledTimes(1);
		expect(colorScheme.resolved).toBe("dark");
	});

	it("InfoTip: the caller's onclick runs and the tip still opens", async () => {
		const spy = vi.fn();
		const screen = await render(RestHandlers, { props: { which: "InfoTip", spy } });
		const btn = screen.getByRole("button", { name: "Help" });
		await btn.click();
		expect(spy).toHaveBeenCalledTimes(1);
		await expect.element(btn).toHaveAttribute("data-state", "open");
	});

	it("SkipLink: the caller's onclick runs and the target still takes focus", async () => {
		const spy = vi.fn();
		const screen = await render(RestHandlers, { props: { which: "SkipLink", spy } });
		// The link sits off screen until it has focus: reach it as a keyboard user does.
		screen.getByRole("link").element().focus();
		await userEvent.keyboard("{Enter}");
		expect(spy).toHaveBeenCalledTimes(1);
		await expect.poll(() => document.activeElement?.id).toBe("main");
	});

	it("Accordion: the caller's onkeydown runs and the arrow still moves focus", async () => {
		const spy = vi.fn();
		const screen = await render(RestHandlers, { props: { which: "Accordion", spy } });
		screen.getByRole("button", { name: "First" }).element().focus();
		await userEvent.keyboard("{ArrowDown}");
		expect(spy).toHaveBeenCalled();
		await expect.element(screen.getByRole("button", { name: "Second" })).toHaveFocus();
	});
});
