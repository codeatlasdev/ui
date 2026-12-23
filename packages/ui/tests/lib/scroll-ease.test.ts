import { afterEach, describe, expect, it } from "bun:test";
import { easeScroll } from "../../src/lib/components/VirtualList/scroll-ease.ts";

// #2656: the ease was counted in frames: half as long at 120 Hz, twice as long on a busy page.
const real = globalThis.requestAnimationFrame;
afterEach(() => {
	globalThis.requestAnimationFrame = real;
});

/** Runs an ease of 300 ms with a frame every `every` ms: when it ended, and each position. */
async function run(every: number, ms = 300) {
	let now = 1000;
	globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
		now += every;
		const at = now;
		queueMicrotask(() => cb(at));
		return 0;
	}) as typeof requestAnimationFrame;
	const at: number[] = [];
	await easeScroll(
		0,
		() => 900,
		(y) => void at.push(y),
		() => true,
		ms
	);
	return { ended: now - 1000, at };
}

describe("easeScroll", () => {
	it("lasts as long on a fast screen as on a busy page, to a frame", async () => {
		for (const every of [8.3, 16.7, 33.3]) {
			const { ended, at } = await run(every);
			expect(Math.abs(ended - 300)).toBeLessThanOrEqual(2 * every);
			expect(at.at(-1)).toBe(900);
			expect(at.every((y, i) => i === 0 || y >= at[i - 1])).toBe(true);
		}
	});

	it("with no duration (motion off) goes there on the first frame", async () => {
		expect((await run(16.7, 0)).at).toEqual([900]);
	});
});
