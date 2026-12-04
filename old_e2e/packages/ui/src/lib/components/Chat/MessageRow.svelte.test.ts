import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./MessageRow.test.svelte";

const row = (c: Element) => c.querySelector(".ca-msg-row") as HTMLElement;
const q = (c: Element, s: string) => c.querySelector(s) as HTMLElement | null;

describe("MessageRow (#667)", () => {
	it("is an article named by its author, with a real time, and passes rest attributes", async () => {
		const screen = await render(Harness, { props: { withAvatar: true } });
		const r = row(screen.container);
		expect(r.tagName).toBe("ARTICLE");
		expect(r.getAttribute("aria-label")).toBe("Message from Ana");
		expect(r.dataset.msg).toBe("m1");
		expect(q(screen.container, ".ca-msg-row__author")?.textContent).toBe("Ana");
		const time = q(screen.container, "time") as HTMLElement;
		expect(time.getAttribute("datetime")).toBe("2026-11-30T14:32:00-03:00");
		expect(q(screen.container, "[data-avatar]")).not.toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a compact row drops the avatar and the header but keeps a readable time", async () => {
		const screen = await render(Harness, { props: { compact: true, withAvatar: true } });
		expect(q(screen.container, "[data-avatar]")).toBeNull();
		expect(q(screen.container, ".ca-msg-row__author")).toBeNull();
		const time = q(screen.container, "time.ca-msg-row__gutter-time") as HTMLElement;
		expect(time.textContent).toBe("14:32");
		// Drawn on hover, but in the accessibility tree always.
		expect(getComputedStyle(time).opacity).toBe("0");
		expect(row(screen.container).getAttribute("aria-label")).toBe("Message from Ana");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a compact row reserves the avatar column so bodies align", async () => {
		const a = await render(Harness, { props: { withAvatar: true } });
		const b = await render(Harness, { props: { compact: true } });
		const left = (c: Element) =>
			(q(c, ".ca-msg-row__body") as HTMLElement).getBoundingClientRect().left;
		expect(Math.abs(left(a.container) - left(b.container))).toBeLessThanOrEqual(1);
	});

	it("shows the reply reference, as a button that jumps when onreplyclick is given", async () => {
		const onreplyclick = vi.fn();
		const screen = await render(Harness, { props: { withReply: true, onreplyclick } });
		const btn = screen.getByRole("button", {
			name: /Go to the quoted message\. Ana: see the logs/,
		});
		await btn.click();
		expect(onreplyclick).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a reply without onreplyclick stays a plain block", async () => {
		const screen = await render(Harness, { props: { withReply: true } });
		expect(q(screen.container, "button.ca-msg-row__reply")).toBeNull();
		expect(q(screen.container, "div.ca-msg-row__reply")?.textContent).toContain("see the logs");
	});

	it("toggles a reaction with its emoji and whether it was already yours", async () => {
		const onreact = vi.fn();
		const screen = await render(Harness, {
			props: {
				reactions: [
					{ emoji: "👍", count: 3, mine: true },
					{ emoji: "🎉", count: 1 },
				],
				onreact,
				withAdd: true,
			},
		});
		const mine = screen.getByRole("button", { name: "👍, 3, you reacted" });
		expect(mine.element().getAttribute("aria-pressed")).toBe("true");
		await mine.click();
		await screen.getByRole("button", { name: "🎉, 1" }).click();
		expect(onreact.mock.calls).toEqual([
			["👍", true],
			["🎉", false],
		]);
		await expect.element(screen.getByRole("button", { name: "Add reaction" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("shows the add-reaction slot even before the first reaction", async () => {
		const screen = await render(Harness, { props: { withAdd: true } });
		await expect.element(screen.getByRole("button", { name: "Add reaction" })).toBeVisible();
	});

	it("without onreact the chips are text, not buttons", async () => {
		const screen = await render(Harness, { props: { reactions: [{ emoji: "👍", count: 3 }] } });
		expect(screen.container.querySelectorAll(".ca-msg-row button").length).toBe(0);
		expect(screen.getByRole("img", { name: "👍, 3" }).element()).toBeTruthy();
	});

	it("marks a pending message and says so in words", async () => {
		const screen = await render(Harness, { props: { state: "pending" } });
		expect(row(screen.container).dataset.state).toBe("pending");
		expect(q(screen.container, ".ca-msg-row__state")?.textContent?.trim()).toBe("Sending");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a failed message offers Retry, only when onretry is given", async () => {
		const onretry = vi.fn();
		const screen = await render(Harness, { props: { state: "failed", onretry } });
		expect(q(screen.container, ".ca-msg-row__state")?.textContent).toContain("Not sent");
		await screen.getByRole("button", { name: "Retry" }).click();
		expect(onretry).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		const bare = await render(Harness, { props: { state: "failed" } });
		expect(bare.container.querySelector(".ca-msg-row__retry")).toBeNull();
	});

	it("says edited in the header, and after the body of a compact row", async () => {
		const full = await render(Harness, { props: { edited: true } });
		expect(q(full.container, ".ca-msg-row__head .ca-msg-row__edited")?.textContent).toBe(
			"(edited)"
		);
		const compact = await render(Harness, { props: { edited: true, compact: true } });
		expect(q(compact.container, ".ca-msg-row__body .ca-msg-row__edited")?.textContent?.trim()).toBe(
			"(edited)"
		);
	});

	it("a highlighted row is tinted apart from a plain one", async () => {
		const plain = await render(Harness, {});
		const lit = await render(Harness, { props: { highlighted: true } });
		const bg = (c: Element) => getComputedStyle(row(c)).backgroundColor;
		expect(row(lit.container).hasAttribute("data-highlighted")).toBe(true);
		expect(bg(lit.container)).not.toBe(bg(plain.container));
		expect(await checkA11y(lit.container)).toHaveNoViolations();
	});
});
