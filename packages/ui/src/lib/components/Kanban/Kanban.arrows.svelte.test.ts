import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./Kanban.test.svelte";

// #1410: a desktop board with columns hidden to a side shows previous/next stage buttons at that edge.
const arrow = (name: "Previous stages" | "Next stages") =>
	document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
const boardEl = () => document.querySelector(".ca-kanban__board") as HTMLElement;
const frame = () => {
	const { promise, resolve } = Promise.withResolvers<void>();
	requestAnimationFrame(() => resolve());
	return promise;
};
/** True once the smooth scroll of a press has come to rest. */
const resting = async () => {
	const before = boardEl().scrollLeft;
	await frame();
	return before === boardEl().scrollLeft;
};
/** One column plus the gap between columns: what a press should scroll by. */
function step() {
	const cols = document.querySelectorAll<HTMLElement>("[data-kanban-column]");
	return cols[1].getBoundingClientRect().left - cols[0].getBoundingClientRect().left;
}

async function overflowing(props: Record<string, unknown> = {}) {
	await page.viewport(800, 700);
	const screen = await render(Harness, props);
	await expect.poll(() => boardEl().scrollWidth - boardEl().clientWidth).toBeGreaterThan(330);
	return screen;
}

describe("Kanban stage arrows (#1410)", () => {
	it("at the start only 'Next stages' shows", async () => {
		const { container } = await overflowing();
		await expect.poll(() => arrow("Next stages")).not.toBeNull();
		expect(arrow("Previous stages")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("'Next stages' scrolls by one column and reveals 'Previous stages'", async () => {
		const { container } = await overflowing();
		const one = step();
		expect(one).toBeGreaterThan(200);
		await expect.poll(() => arrow("Next stages")).not.toBeNull();
		await page.getByRole("button", { name: "Next stages" }).click();
		await expect.poll(() => Math.abs(boardEl().scrollLeft - one)).toBeLessThan(2);
		await expect.poll(() => arrow("Previous stages")).not.toBeNull();
		expect(arrow("Next stages")).not.toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("at the end 'Next stages' is gone and focus lands on 'Previous stages', which scrolls back", async () => {
		const { container } = await overflowing();
		await expect.poll(() => arrow("Next stages")).not.toBeNull();
		for (let i = 0; i < 6 && arrow("Next stages"); i++) {
			arrow("Next stages")?.click();
			await expect.poll(resting, { timeout: 5000 }).toBe(true);
		}
		await expect.poll(() => arrow("Next stages")).toBeNull();
		expect(arrow("Previous stages")).not.toBeNull();
		await expect.poll(() => document.activeElement).toBe(arrow("Previous stages"));
		expect(await checkA11y(container)).toHaveNoViolations();
		for (let i = 0; i < 6 && arrow("Previous stages"); i++) {
			arrow("Previous stages")?.click();
			await expect.poll(resting, { timeout: 5000 }).toBe(true);
		}
		await expect.poll(() => boardEl().scrollLeft).toBe(0);
		await expect.poll(() => arrow("Previous stages")).toBeNull();
		expect(arrow("Next stages")).not.toBeNull();
		await expect.poll(() => document.activeElement).toBe(arrow("Next stages"));
	});

	it("the buttons work from the keyboard", async () => {
		await overflowing();
		await expect.poll(() => arrow("Next stages")).not.toBeNull();
		const next = arrow("Next stages") as HTMLButtonElement;
		next.focus();
		expect(document.activeElement).toBe(next);
		const one = step();
		await userEvent.keyboard("{Enter}");
		await expect.poll(() => Math.abs(boardEl().scrollLeft - one)).toBeLessThan(2);
	});

	it("no overflow, no buttons", async () => {
		await page.viewport(1800, 700);
		const { container } = await render(Harness);
		await expect
			.poll(() => document.querySelector("[data-kanban-column]")?.getBoundingClientRect().width)
			.toBeGreaterThan(200);
		expect(boardEl().scrollWidth).toBeLessThanOrEqual(boardEl().clientWidth);
		expect(arrow("Next stages")).toBeNull();
		expect(arrow("Previous stages")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("the compact layout has none", async () => {
		await page.viewport(800, 700);
		const { container } = await render(Harness, { compact: true });
		await expect.poll(() => document.querySelector(".ca-kanban--mobile")).not.toBeNull();
		await frame();
		expect(arrow("Next stages")).toBeNull();
		expect(arrow("Previous stages")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
