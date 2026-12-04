import { afterEach, beforeEach } from "vitest";
import { cdp } from "vitest/browser";
import { SLOW_FLOW } from "./settled";

/** Runs the enclosing `describe` under CDP CPU throttling of `rate`x; every test starts and ends with it set/cleared. */
export function useCpuThrottle(rate: number) {
	beforeEach(async () => {
		await cdp().send("Emulation.setCPUThrottlingRate", { rate });
	});
	afterEach(async () => {
		await cdp().send("Emulation.setCPUThrottlingRate", { rate: 1 });
	});
}

/**
 * Timeout of a throttled flow: a hang detector, not an assertion. Throttling multiplies the host's own speed, and a
 * slower host beside the other test files passed 90 s at 150x (Windows, #1250): SLOW_FLOW units.
 */
export const throttleBudget = (rate: number) => (rate >= 150 ? 2 * SLOW_FLOW : SLOW_FLOW);
