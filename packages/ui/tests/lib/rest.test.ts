import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { restWhenAway } from "../../src/lib/stores/rest.js";
import { measureOverflow } from "../../src/lib/utils/overflow-measure.js";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

const loop = (animationName: string, iterations: number) => {
	const state = { animationName, running: true };
	return Object.assign(state, {
		effect: { getTiming: () => ({ iterations }) },
		pause: () => (state.running = false),
		play: () => (state.running = true),
	});
};

describe("restWhenAway (#2655)", () => {
	it("pauses the kit's endless loops only, and plays them again", () => {
		const all = [
			loop("ca-spin", Number.POSITIVE_INFINITY),
			loop("ca-dialog-in", 1),
			loop("mine", Number.POSITIVE_INFINITY),
		];
		Object.defineProperty(document, "getAnimations", { value: () => all, configurable: true });
		Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
		const stop = restWhenAway();
		document.dispatchEvent(new Event("visibilitychange"));
		expect(document.documentElement.hasAttribute("data-ca-resting")).toBe(true);
		expect(all.map((a) => a.running)).toEqual([false, true, true]);
		stop();
		expect(all[0].running).toBe(true);
	});
});

describe("measureOverflow max (#2824)", () => {
	it("moves what is past the most that may stay, keeping the pinned one", () => {
		const items = Array.from({ length: 4 }, () => {
			const el = document.createElement("button");
			el.getBoundingClientRect = () => ({ width: 10 }) as DOMRect;
			return el;
		});
		const container = { clientWidth: 1000 } as HTMLElement;
		const moved = measureOverflow({
			items,
			container,
			reserve: 10,
			gap: 0,
			pinned: (el) => el === items[3],
			max: 2,
		});
		expect([...moved]).toEqual([2]);
	});
});
