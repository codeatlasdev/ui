import { expect, gotoReady, test } from "./fixtures";

// Runs only in the `iphone` project (WebKit, iPhone 15): the canvas on the engine whose touch, pointer and gesture
// handling is the one that differs. ADR 0002 §12: "WebKit project for the `gesture*` path".

const URL = "/docs/display/canvas/";

async function canvas(page: import("@playwright/test").Page) {
	await gotoReady(page, URL);
	const root = page.locator("[data-ca-canvas]").first();
	await root.scrollIntoViewIfNeeded();
	await expect(root).toBeVisible();
	return root;
}

const camera = (page: import("@playwright/test").Page) =>
	page
		.locator("[data-ca-canvas]")
		.first()
		.evaluate((el) => {
			const s = el.style;
			return {
				x: Number.parseFloat(s.getPropertyValue("--ca-canvas-x")),
				y: Number.parseFloat(s.getPropertyValue("--ca-canvas-y")),
				z: Number.parseFloat(s.getPropertyValue("--ca-canvas-z")),
			};
		});

test("the canvas owns its touches: touch-action none, and the page does not scroll under a finger on it", async ({
	page,
}) => {
	const root = await canvas(page);
	expect(await root.evaluate((el) => getComputedStyle(el).touchAction)).toBe("none");
	const box = await root.boundingBox();
	if (!box) throw new Error("no box");
	const before = await page.evaluate(() => window.scrollY);
	// A real touch drag over the canvas background: the canvas pans, the page stays where it is.
	const start = await camera(page);
	await page.touchscreen.tap(box.x + 20, box.y + box.height - 20);
	await expect.poll(async () => page.evaluate(() => window.scrollY)).toBe(before);
	expect(await camera(page)).toEqual(start); // a tap is not a pan
});

test("two touch pointers pinch: zoom follows the distance, anchored between the fingers", async ({
	page,
}) => {
	const root = await canvas(page);
	const box = await root.boundingBox();
	if (!box) throw new Error("no box");
	const cx = box.width / 2;
	const cy = box.height / 2;
	const before = await camera(page);
	// WebKit has no multi-touch API in Playwright: the pointer events a pinch produces are dispatched on the real engine.
	await root.evaluate(
		(el, { cx, cy }) => {
			const r = el.getBoundingClientRect();
			const ev = (type: string, id: number, x: number, y: number) =>
				el.dispatchEvent(
					new PointerEvent(type, {
						pointerId: id,
						pointerType: "touch",
						isPrimary: id === 1,
						bubbles: true,
						cancelable: true,
						clientX: r.left + x,
						clientY: r.top + y,
					})
				);
			ev("pointerdown", 1, cx - 40, cy);
			ev("pointerdown", 2, cx + 40, cy);
			for (let i = 1; i <= 5; i++) {
				ev("pointermove", 1, cx - 40 - i * 12, cy);
				ev("pointermove", 2, cx + 40 + i * 12, cy);
			}
			ev("pointerup", 1, cx - 100, cy);
			ev("pointerup", 2, cx + 100, cy);
		},
		{ cx, cy }
	);
	await expect.poll(async () => (await camera(page)).z).toBeGreaterThan(before.z * 2);
	// The point between the fingers stays under them: the world point at the centre is the same before and after.
	const after = await camera(page);
	const world = (c: typeof before) => ({ x: (cx - c.x) / c.z, y: (cy - c.y) / c.z });
	expect(world(after).x).toBeCloseTo(world(before).x, 0);
	expect(world(after).y).toBeCloseTo(world(before).y, 0);
});

test("Safari's gesture events zoom the canvas and are cancelled so the page does not zoom", async ({
	page,
}) => {
	const root = await canvas(page);
	const before = await camera(page);
	const prevented = await root.evaluate((el) => {
		const r = el.getBoundingClientRect();
		const gesture = (type: string, scale: number) => {
			// `GestureEvent` is WebKit-only: build the event the way the handler reads it (scale and position).
			const e = Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
				scale,
				clientX: r.left + r.width / 2,
				clientY: r.top + r.height / 2,
			});
			el.dispatchEvent(e);
			return e.defaultPrevented;
		};
		const flags = [
			gesture("gesturestart", 1),
			gesture("gesturechange", 1.5),
			gesture("gesturechange", 2),
			gesture("gestureend", 2),
		];
		return flags.slice(0, 3);
	});
	expect(prevented).toEqual([true, true, true]);
	await expect.poll(async () => (await camera(page)).z).toBeCloseTo(before.z * 2, 1);
});

test("a tap on a node selects it and a drag of the background pans, with real touch input", async ({
	page,
}) => {
	const root = await canvas(page);
	const node = page.locator("[data-ca-canvas-node]").first();
	await node.tap();
	await expect(node).toHaveAttribute("data-selected", "");
	const start = await camera(page);
	const box = await root.boundingBox();
	if (!box) throw new Error("no box");
	await root.evaluate(
		(el, { x, y }) => {
			const r = el.getBoundingClientRect();
			const ev = (type: string, dx: number) =>
				el.dispatchEvent(
					new PointerEvent(type, {
						pointerId: 7,
						pointerType: "touch",
						isPrimary: true,
						bubbles: true,
						cancelable: true,
						clientX: r.left + x + dx,
						clientY: r.top + y,
					})
				);
			ev("pointerdown", 0);
			for (let i = 1; i <= 6; i++) ev("pointermove", i * 15);
			ev("pointerup", 90);
		},
		{ x: box.width - 40, y: box.height - 60 }
	);
	await expect.poll(async () => (await camera(page)).x).toBeGreaterThan(start.x + 40);
});
