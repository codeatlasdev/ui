import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { resetMedia, touchScreen } from "../../../../tests/media";
import { touchTarget } from "../../../../tests/touch-target";
import { setLocale } from "../../i18n/index.js";
import MessageFeedback from "./MessageFeedback.svelte";

const polite = () => document.querySelector('[data-ca-announcer="polite"]')?.textContent;

afterEach(async () => {
	vi.restoreAllMocks();
	setLocale("en");
	await resetMedia();
});

describe("MessageFeedback", () => {
	it("is a named group of two toggle buttons", async () => {
		const screen = await render(MessageFeedback, { value: null });
		await expect.element(screen.getByRole("group", { name: "Rate this response" })).toBeVisible();
		const good = screen.getByRole("button", { name: "Good response" }).element();
		const bad = screen.getByRole("button", { name: "Bad response" }).element();
		expect(good.getAttribute("aria-pressed")).toBe("false");
		expect(bad.getAttribute("aria-pressed")).toBe("false");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("aria-pressed follows the value", async () => {
		const screen = await render(MessageFeedback, { value: "down" });
		expect(
			screen.getByRole("button", { name: "Bad response" }).element().getAttribute("aria-pressed")
		).toBe("true");
		expect(
			screen.getByRole("button", { name: "Good response" }).element().getAttribute("aria-pressed")
		).toBe("false");
	});

	it("Tab reaches the group once, arrows move, Enter chooses", async () => {
		const onchange = vi.fn();
		const screen = await render(MessageFeedback, { value: null, onchange });
		await userEvent.tab();
		const good = screen.getByRole("button", { name: "Good response" }).element();
		const bad = screen.getByRole("button", { name: "Bad response" }).element();
		expect(document.activeElement).toBe(good);
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toBe(bad);
		await userEvent.keyboard("{Enter}");
		expect(onchange).toHaveBeenLastCalledWith("down");
		await expect.poll(() => bad.getAttribute("aria-pressed")).toBe("true");
		await userEvent.keyboard("{ArrowLeft}");
		expect(document.activeElement).toBe(good);
	});

	it("pressing the chosen one again clears it", async () => {
		const onchange = vi.fn();
		const screen = await render(MessageFeedback, { value: "up", onchange });
		await screen.getByRole("button", { name: "Good response" }).click();
		expect(onchange).toHaveBeenCalledExactlyOnceWith(null);
	});

	it("a thumbs down with reasons offers them, and sends the pick", async () => {
		const onreason = vi.fn();
		const screen = await render(MessageFeedback, {
			value: "down",
			reasons: ["Wrong", "Too long"],
			onreason,
		});
		await expect.element(screen.getByRole("group", { name: "What went wrong?" })).toBeVisible();
		await screen.getByRole("button", { name: "Too long" }).click();
		expect(onreason).toHaveBeenCalledExactlyOnceWith("Too long");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("reasons stay hidden for a thumbs up", async () => {
		const screen = await render(MessageFeedback, { value: "up", reasons: ["Wrong"] });
		expect(screen.getByRole("button", { name: "Wrong" }).elements()).toHaveLength(0);
	});

	it("buttons are the touch target on a phone and stay visible without hover", async () => {
		await touchScreen();
		const screen = await render(MessageFeedback, { value: null });
		for (const b of screen.getByRole("button").elements()) {
			const r = b.getBoundingClientRect();
			expect(r.width).toBeGreaterThanOrEqual(touchTarget());
			expect(r.height).toBeGreaterThanOrEqual(touchTarget());
			expect(getComputedStyle(b).opacity).toBe("1");
		}
	});

	it("the focused button draws a ring", async () => {
		const screen = await render(MessageFeedback, { value: null });
		await userEvent.tab();
		const b = screen.getByRole("button", { name: "Good response" }).element();
		expect(document.activeElement).toBe(b);
		expect(getComputedStyle(b).outlineStyle).not.toBe("none");
	});

	it("with copy text, Copy writes it and says Copied", async () => {
		const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
		const screen = await render(MessageFeedback, { value: null, copy: "the answer" });
		await screen.getByRole("button", { name: "Copy message" }).click();
		expect(write).toHaveBeenCalledWith("the answer");
		await expect.poll(polite).toBe("Copied");
	});

	it("a refused copy says it could not, politely, and shows no check", async () => {
		vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
		vi.spyOn(document, "execCommand").mockReturnValue(false);
		const screen = await render(MessageFeedback, { value: null, copy: "x" });
		const btn = screen.getByRole("button", { name: "Copy message" });
		await btn.click();
		await expect.poll(polite).toBe("Could not copy");
		expect(btn.element().querySelector("svg.lucide-check")).toBeNull();
	});
});
