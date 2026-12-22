import { describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ToolCallCard from "./ToolCallCard.svelte";
import ToolTrace from "./ToolTrace.svelte";
import type { ToolPart } from "./chat.js";

const card = (c: Element) => c.querySelector(".ca-toolcall") as HTMLElement;

// #2352: a stopped call, a step's duration and one row for the calls of a turn.
describe("ToolCallCard cancelled and durationMs (#2352)", () => {
	it("a cancelled call is not an error and never times out", async () => {
		const { container } = render(ToolCallCard, {
			part: { name: "read", state: "cancelled", errorText: "aborted" },
			timeoutMs: 1,
		} as never);
		await new Promise((r) => queueMicrotask(() => r(0)));
		expect(card(container).getAttribute("aria-label")).toBe("read: Stopped");
		expect(card(container).dataset.state).toBe("cancelled");
		expect(container.querySelector(".ca-toolcall__error")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("shows how long a call took", () => {
		for (const [ms, text] of [
			[800, "800ms"],
			[1500, "1.5s"],
			[65_000, "1m 5s"],
		] as const) {
			const { container } = render(ToolCallCard, {
				part: { name: "search", state: "done", durationMs: ms },
			} as never);
			expect(container.querySelector(".ca-toolcall__time")?.textContent).toBe(text);
		}
	});
});

describe("ToolTrace (#2352)", () => {
	const done = (name: string): ToolPart => ({ name, state: "done", durationMs: 1000 });

	it("is one collapsed row that opens into the cards", async () => {
		const parts: ToolPart[] = [
			...["a", "b", "c", "d"].map(done),
			{ name: "e", state: "running" },
			{ name: "f", state: "pending" },
		];
		const { container } = render(ToolTrace, { parts } as never);
		const row = byRole(container, "button", { name: /e: Running/ });
		expect(row.getAttribute("aria-expanded")).toBe("false");
		expect(row.textContent).toContain("5 of 6");
		expect(row.textContent).toContain("4s");
		const steps = container.querySelector(".ca-tooltrace__steps") as HTMLElement;
		expect(steps.hidden).toBe(true);
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(row);
		expect(steps.hidden).toBe(false);
		expect(steps.querySelectorAll(".ca-toolcall").length).toBe(6);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("a finished turn names its failure, else the stop, else the last step", () => {
		const row = (parts: ToolPart[]) =>
			render(ToolTrace, { parts } as never).container.querySelector(".ca-tooltrace") as HTMLElement;
		const cut: ToolPart = { name: "x", state: "cancelled" };
		expect(row([done("a"), { name: "b", state: "error" }, cut]).dataset.state).toBe("error");
		expect(row([done("a"), cut]).dataset.state).toBe("cancelled");
		expect(row([done("a"), done("b")]).textContent).toContain("2 of 2");
	});

	it("opens for a call that waits for approval, and draws it", async () => {
		const { container } = render(ToolTrace, {
			parts: [done("a"), { name: "b", state: "awaiting_approval" }],
		} as never);
		await until(() => !(container.querySelector(".ca-tooltrace__steps") as HTMLElement).hidden);
		expect(
			byRole(container, "button", { name: /b: Waiting for approval/ }).getAttribute("aria-expanded")
		).toBe("true");
	});
});
