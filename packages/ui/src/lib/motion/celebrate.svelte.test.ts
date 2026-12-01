import { afterEach, describe, expect, it, vi } from "vitest";
import { celebrate } from "./index.js";
import { reduce } from "./motion-test-utils.js";

// #1100: celebrate() draws 120 particles on a canvas of its own and removes it when done, once per
// key (a duplicated effect cannot fire it twice), and does nothing under reduced motion.
const canvases = () => document.querySelectorAll("canvas[data-ca-confetti]");
let n = 0;
const key = () => `milestone-${++n}`;

afterEach(async () => {
	vi.useRealTimers();
	for (const c of canvases()) c.remove();
	await reduce(false);
});

describe("celebrate (#1100)", () => {
	it("creates a canvas with 120 particles and removes it when it ends", async () => {
		vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
		const run = await celebrate();
		expect(run?.particles).toBe(120);
		expect(canvases()).toHaveLength(1);
		const canvas = canvases()[0] as HTMLCanvasElement;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(getComputedStyle(canvas).pointerEvents).toBe("none");
		vi.advanceTimersByTime(500);
		expect(canvases()).toHaveLength(1);
		vi.advanceTimersByTime(6000);
		await run?.done;
		expect(canvases()).toHaveLength(0);
	});

	it("takes the particle count from the options", async () => {
		vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
		const run = await celebrate({ particles: 30 });
		expect(run?.particles).toBe(30);
		run?.cancel();
		expect(canvases()).toHaveLength(0);
	});

	it("paints something", async () => {
		vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
		const run = await celebrate();
		vi.advanceTimersByTime(300);
		const canvas = canvases()[0] as HTMLCanvasElement;
		const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
		const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
		expect(data.some((v, i) => i % 4 === 3 && v > 0)).toBe(true);
		run?.cancel();
	});

	it("renders nothing under reduced motion", async () => {
		await reduce(true);
		expect(await celebrate()).toBeUndefined();
		expect(canvases()).toHaveLength(0);
	});

	it("runs once per key, even when called twice in the same tick", async () => {
		vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
		const k = key();
		const [a, b] = await Promise.all([celebrate({ key: k }), celebrate({ key: k })]);
		expect([a, b].filter(Boolean)).toHaveLength(1);
		expect(canvases()).toHaveLength(1);
		(a ?? b)?.cancel();
		// It stays celebrated after the run ended.
		expect(await celebrate({ key: k })).toBeUndefined();
		// Another key is another milestone.
		const other = await celebrate({ key: key() });
		expect(other).toBeDefined();
		other?.cancel();
	});

	it("a persisted store of seen keys decides, and is told", async () => {
		vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
		const seen = new Set(["old"]);
		expect(await celebrate({ key: "old", once: seen })).toBeUndefined();
		const run = await celebrate({ key: "new", once: seen });
		expect(run).toBeDefined();
		expect(seen.has("new")).toBe(true);
		run?.cancel();
	});
});
