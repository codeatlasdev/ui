import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { input, open } from "../../../../tests/command-palette";
import { SLOW_FLOW } from "../../../../tests/settled";
import { throttleBudget, useCpuThrottle } from "../../../../tests/throttle";

// #97: a starved CPU (CI under load) turns every Playwright step into hundreds of ms. These are the
// same flows as CommandPalette.svelte.test.ts under CDP CPU throttling, so the slow-machine
// behaviour is reproduced on demand instead of only in the full suite.
// minQueryLength: 40x is enough to exercise the open-time state race; 150x adds no signal here
// because the test has too many CDP steps to fit reliably within any reasonable budget at that rate.
describe("CommandPalette under 40x CPU throttle — minQueryLength (#97)", () => {
	useCpuThrottle(40);

	it(
		"opens with clean state; minQueryLength filters at threshold",
		async () => {
			// open() proves: dialog mounts, input gets focus synchronously (no rAF race)
			await open({ minQueryLength: 3 });
			// At threshold → filter to one result; fill() = 1 CDP call, not per-char keyboard events
			await input().fill(" rep ");
			await expect.element(page.getByRole("option")).toHaveLength(1);
		},
		SLOW_FLOW
	);
});

// ArrowDown: both 40x and 150x exercise the selection-state race.
// Wall time at 150x scales with throttle (see the budget below).
// A short title: Vitest names the trace file with the full title and a name over 255 bytes fails with
// ENAMETOOLONG, losing the trace exactly when the test fails.
describe.each([40, 150])("CommandPalette %dx throttle, ArrowDown (#97)", (rate) => {
	useCpuThrottle(rate);

	it(
		"ArrowDown/ArrowUp move aria-selected",
		async () => {
			// Minimal: one Down + one Up proves selection moves without rAF race.
			// Full clamping coverage lives in CommandPalette.svelte.test.ts (no throttle).
			await open();
			const options = page.getByRole("option");
			await expect.element(options.nth(0)).toHaveAttribute("aria-selected", "true");
			await userEvent.keyboard("{ArrowDown}");
			await expect.element(options.nth(1)).toHaveAttribute("aria-selected", "true");
			await userEvent.keyboard("{ArrowUp}");
			await expect.element(options.nth(0)).toHaveAttribute("aria-selected", "true");
		},
		throttleBudget(rate)
	);
});
