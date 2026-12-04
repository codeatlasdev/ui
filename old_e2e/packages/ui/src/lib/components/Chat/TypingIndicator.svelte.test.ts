import { afterEach, describe, expect, it } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import TypingIndicator from "./TypingIndicator.svelte";

const text = (c: Element) => c.querySelector(".ca-typing__text")?.textContent;
const dots = (c: Element) => c.querySelector(".ca-typing__dots") as HTMLElement | null;

afterEach(async () => {
	await cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
	});
});

describe("TypingIndicator (#666)", () => {
	it("writes the sentence for one, two, three and many names", async () => {
		const screen = await render(TypingIndicator, { names: ["Ana"] });
		expect(text(screen.container)).toBe("Ana is typing…");
		await screen.rerender({ names: ["Ana", "Bruno"] });
		expect(text(screen.container)).toBe("Ana and Bruno are typing…");
		await screen.rerender({ names: ["Ana", "Bruno", "Caio"] });
		expect(text(screen.container)).toBe("Ana, Bruno and Caio are typing…");
		await screen.rerender({ names: ["Ana", "Bruno", "Caio", "Dani", "Eli"] });
		expect(text(screen.container)).toBe("Ana, Bruno and 3 others are typing…");
	});

	it("is a polite live region that exists before it has text", async () => {
		const screen = await render(TypingIndicator, { names: [] });
		const live = screen.container.querySelector(".ca-typing") as HTMLElement;
		expect(live.getAttribute("role")).toBe("status");
		expect(live.getAttribute("aria-live")).toBe("polite");
		expect(text(screen.container)).toBeUndefined();
		await screen.rerender({ names: ["Ana"] });
		expect(screen.container.querySelector(".ca-typing")).toBe(live);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("shows a label with no names while active", async () => {
		const screen = await render(TypingIndicator, { active: true });
		expect(text(screen.container)).toBe("Typing…");
		await screen.rerender({ active: true, label: "Thinking…" });
		expect(text(screen.container)).toBe("Thinking…");
		await screen.rerender({ active: false });
		expect(text(screen.container)).toBeUndefined();
	});

	it("animates the dots, and under reduced motion shows only the sentence", async () => {
		const screen = await render(TypingIndicator, { names: ["Ana"] });
		expect(dots(screen.container)?.getAttribute("aria-hidden")).toBe("true");
		expect(getComputedStyle(dots(screen.container) as HTMLElement).display).not.toBe("none");
		expect(
			getComputedStyle(dots(screen.container)?.firstElementChild as Element).animationName
		).toContain("ca-typing-bounce");
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		await expect
			.poll(() => getComputedStyle(dots(screen.container) as HTMLElement).display)
			.toBe("none");
		expect(text(screen.container)).toBe("Ana is typing…");
	});

	it("keeps one line of height when empty, and none with reserve off", async () => {
		const screen = await render(TypingIndicator, { names: [] });
		const row = screen.container.querySelector(".ca-typing") as HTMLElement;
		expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(20);
		await screen.rerender({ names: [], reserve: false });
		expect(row.getBoundingClientRect().height).toBe(0);
	});
});
