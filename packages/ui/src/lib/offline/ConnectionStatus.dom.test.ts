import { afterEach, beforeEach, describe, expect, it, jest, mock } from "bun:test";
import { tick } from "svelte";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import ConnectionStatus from "./ConnectionStatus.svelte";

// #1829: a Wi-Fi with no route to the API still reports `online`. `probe` asks the app whether it can reach its
// server: the banner shows offline while it answers false (or fails), and every `probeEvery` ms it asks again.
const settle = async () => {
	for (let i = 0; i < 5; i++) await Promise.resolve();
	await tick();
};
const banner = (root: HTMLElement) =>
	root.querySelector('[role="status"]')?.textContent?.trim() ?? "";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("ConnectionStatus probe (#1829)", () => {
	it("shows offline while the probe fails, asks again on its interval, and hides once it answers", async () => {
		const answers = [false, true];
		const probe = mock(() => Promise.resolve(answers.shift() ?? true));
		const screen = render(ConnectionStatus, { probe, probeEvery: 1000 });
		await settle();
		expect(probe).toHaveBeenCalledTimes(1);
		expect(banner(screen.container)).not.toBe("");
		jest.advanceTimersByTime(1000);
		await settle();
		expect(probe).toHaveBeenCalledTimes(2);
		expect(banner(screen.container)).toBe("");
	});

	it("treats a probe that throws as offline, and stops asking once unmounted", async () => {
		const probe = mock(() => Promise.reject(new Error("502")));
		const screen = render(ConnectionStatus, { probe, probeEvery: 1000 });
		await settle();
		expect(banner(screen.container)).not.toBe("");
		screen.unmount();
		jest.advanceTimersByTime(5000);
		expect(probe).toHaveBeenCalledTimes(1);
	});

	it("the offline banner from a failed probe has no axe violations", async () => {
		jest.useRealTimers();
		const screen = render(ConnectionStatus, { probe: () => Promise.resolve(false) });
		await settle();
		expect(banner(screen.container)).not.toBe("");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("an explicit status wins over the probe, which is then never called", async () => {
		const probe = mock(() => Promise.resolve(false));
		const screen = render(ConnectionStatus, { probe, status: "live" });
		await settle();
		expect(probe).not.toHaveBeenCalled();
		expect(banner(screen.container)).toBe("");
	});
});
