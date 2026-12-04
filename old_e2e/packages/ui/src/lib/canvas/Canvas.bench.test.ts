import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import Bench from "./CanvasBench.test.svelte";
import type { CanvasDoc } from "./core/types.js";
import type { CanvasState } from "./state.svelte.js";

// #801, ADR 0002 §6: panning and zooming a flow of 1,000 interactive nodes and 1,500 edges, culling on, p95 frame
// <= 16.7 ms on a desktop profile. The unit is the main-thread cost of one camera step: the camera change, the render
// it causes (`flushSync`) and the style and layout the browser then needs (read back through the DOM), which is what
// decides whether a frame fits in 16.7 ms; the compositor then moves one transformed layer. Measuring the interval
// between `requestAnimationFrame` calls instead does not work in headless Chromium: an EMPTY canvas shows the same
// periodic 117-133 ms gaps (checked while writing this), so it measures the harness, not the canvas.
// A release check (`bun run test:bench`), not a gate: it skips itself on a loaded machine, where a frame budget is
// measured against everything else that is running.
const busy = Number(import.meta.env.CA_BENCH_LOAD) > 0.5;
const FRAME_MS = 1000 / 60;
function flow(n: number, edges: number): CanvasDoc {
	const cols = 50;
	return {
		nodes: Array.from({ length: n }, (_, i) => ({
			id: `n${i}`,
			x: (i % cols) * 300,
			y: Math.floor(i / cols) * 140,
			width: 240,
			height: 80,
			data: { title: `Block ${i}` },
		})),
		edges: Array.from({ length: edges }, (_, i) => ({
			id: `e${i}`,
			fromNode: `n${i % n}`,
			fromPort: "out",
			toNode: `n${(i * 7 + 1) % n}`,
			toPort: "in",
		})),
	};
}

const percentile = (xs: number[], p: number) =>
	[...xs].sort((a, b) => a - b)[Math.floor(xs.length * p)];

describe("Canvas frame time, 1,000 nodes and 1,500 edges", () => {
	it.skipIf(busy)(
		"a camera step costs a frame or less on the main thread (p95 <= 16.7 ms)",
		async () => {
			let api: CanvasState | undefined;
			await render(Bench, { doc: flow(1000, 1500), onready: (a: CanvasState) => (api = a) });
			await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
			const s = api as CanvasState;
			const el = document.querySelector("[data-ca-canvas]") as HTMLElement;
			const run = (count: number, step: (i: number) => void) => {
				const cost: number[] = [];
				for (let i = 0; i < count; i++) {
					const t = performance.now();
					step(i);
					flushSync();
					getComputedStyle(el).getPropertyValue("--ca-canvas-x"); // style
					el.getBoundingClientRect(); // layout
					cost.push(performance.now() - t);
				}
				return cost.slice(5); // the first steps pay for the first render
			};
			const pan = run(180, (i) => s.panBy(i % 2 ? 14 : -14, 6));
			const zoom = run(120, (i) => s.zoomBy(i % 2 ? 1.04 : 1 / 1.04, { x: 400, y: 300 }));
			const report = (name: string, xs: number[]) =>
				`${name}: p50 ${percentile(xs, 0.5).toFixed(1)} ms, p95 ${percentile(xs, 0.95).toFixed(1)} ms, max ${Math.max(...xs).toFixed(1)} ms`;
			console.info(
				`canvas bench (1000 nodes, 1500 edges)\n  ${report("pan", pan)}\n  ${report("zoom", zoom)}`
			);
			expect(percentile(pan, 0.95)).toBeLessThanOrEqual(FRAME_MS);
			expect(percentile(zoom, 0.95)).toBeLessThanOrEqual(FRAME_MS);
			// Culling is what makes that possible: far fewer nodes than the flow have an element.
			expect(document.querySelectorAll("[data-ca-canvas-node]").length).toBeLessThan(150);
		},
		60_000
	);
});
