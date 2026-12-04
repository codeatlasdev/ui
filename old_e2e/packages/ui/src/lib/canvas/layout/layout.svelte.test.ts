import { describe, expect, it } from "vitest";
import type { CanvasDoc } from "../core/types.js";
import { dagreLayout, elkLayout, workerLayout } from "./index.js";

// #801: a layout in a real Worker. The message protocol is covered in bun (tests/canvas-layout-engines.test.ts) with
// the real engines; this proves it in a browser with a real worker thread and that the page stays free meanwhile.
const worker = () =>
	new Worker(new URL("./layoutWorkerEntry.worker.ts", import.meta.url), { type: "module" });

function flow(n: number): CanvasDoc {
	return {
		nodes: Array.from({ length: n }, (_, i) => ({
			id: `n${i}`,
			x: 0,
			y: 0,
			width: 240,
			height: 80,
		})),
		edges: Array.from({ length: n * 2 }, (_, i) => ({
			id: `e${i}`,
			fromNode: `n${i % n}`,
			toNode: `n${(i * 5 + 3) % n}`,
		})),
	};
}
const sizes = (d: CanvasDoc) =>
	Object.fromEntries(d.nodes.map((n) => [n.id, { width: n.width, height: n.height }]));

describe("workerLayout in a browser", () => {
	for (const engine of ["dagre", "elk"] as const) {
		it(`${engine}: same positions as on the page`, async () => {
			const d = flow(60);
			const layout = workerLayout(worker, engine);
			try {
				const inline = await (engine === "dagre"
					? dagreLayout({ load: () => import("@dagrejs/dagre") })
					: elkLayout({ load: () => import("elkjs/lib/elk.bundled.js") }))(d, sizes(d));
				expect(await layout(d, sizes(d))).toEqual(inline);
			} finally {
				layout.terminate();
			}
		});
	}

	it("the page keeps running while the worker lays out a big flow", async () => {
		const d = flow(400);
		const layout = workerLayout(worker, "elk");
		try {
			// A message channel tick: runs in between any two tasks of the page, so it counts only if the page is free.
			let ticks = 0;
			const channel = new MessageChannel();
			channel.port1.onmessage = () => {
				ticks++;
				channel.port2.postMessage(0);
			};
			channel.port2.postMessage(0);
			const positions = await layout(d, sizes(d));
			channel.port1.close();
			expect(Object.keys(positions)).toHaveLength(400);
			expect(ticks).toBeGreaterThan(5);
		} finally {
			layout.terminate();
		}
	}, 60_000);

	it("a worker that cannot load the engine rejects with the package to install", async () => {
		const layout = workerLayout(
			() =>
				new Worker(new URL("./layoutWorkerNone.worker.ts", import.meta.url), { type: "module" }),
			"dagre"
		);
		try {
			await expect(layout(flow(3), sizes(flow(3)))).rejects.toThrow("@dagrejs/dagre");
		} finally {
			layout.terminate();
		}
	});
});
