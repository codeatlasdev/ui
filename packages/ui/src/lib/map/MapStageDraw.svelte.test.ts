import { ScatterplotLayer } from "@deck.gl/layers";
import type { Map as GlMap } from "maplibre-gl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { colorScheme } from "../stores/color-scheme.svelte.js";
import Harness from "./MapStage.test.svelte";

afterEach(() => colorScheme.setPreference("light"));

type Pt = [number, number];
const CENTER: Pt = [-46.6, -23.5];

async function mount(props: Record<string, unknown> = {}) {
	let map: GlMap | undefined;
	let draft: Pt[] = [];
	const screen = await render(Harness, {
		onready: (m: GlMap) => (map = m),
		ondraft: (d: Pt[]) => (draft = d),
		...props,
	});
	await vi.waitFor(() => expect(map?.isStyleLoaded()).toBe(true), { timeout: 10_000 });
	const m = map as GlMap;
	const canvas = m.getCanvas();
	const rect = () => canvas.getBoundingClientRect();
	const at = (lngLat: Pt) => {
		const p = m.project(lngLat);
		return { bubbles: true, clientX: rect().left + p.x, clientY: rect().top + p.y, button: 0 };
	};
	return {
		screen,
		map: m,
		draft: () => draft,
		/** A full click: move, press, release, click. */
		click(lngLat: Pt) {
			const init = at(lngLat);
			canvas.dispatchEvent(new MouseEvent("mousemove", init));
			canvas.dispatchEvent(new MouseEvent("mousedown", init));
			canvas.dispatchEvent(new MouseEvent("mouseup", init));
			canvas.dispatchEvent(new MouseEvent("click", init));
		},
		/** Press at `from`, release at `to`: a pan, which maplibre does not report as a click. */
		drag(from: Pt, to: Pt) {
			canvas.dispatchEvent(new MouseEvent("mousedown", at(from)));
			canvas.dispatchEvent(new MouseEvent("mousemove", at(to)));
			canvas.dispatchEvent(new MouseEvent("mouseup", at(to)));
			canvas.dispatchEvent(new MouseEvent("click", at(to)));
		},
		key(key: string, init: KeyboardEventInit = {}) {
			canvas.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...init }));
		},
	};
}

const polygon = { shape: "polygon" as const };
// Three points that are far apart on screen at zoom 4.
const A: Pt = [-50, -20];
const B: Pt = [-42, -20];
const C: Pt = [-46, -27];

describe("onmapclick", () => {
	it("reports the lng/lat of a plain click when not drawing", async () => {
		const onmapclick = vi.fn();
		const { click, draft } = await mount({ onmapclick });
		click(A);
		await vi.waitFor(() => expect(onmapclick).toHaveBeenCalledTimes(1));
		const e = onmapclick.mock.calls[0]?.[0] as { lng: number; lat: number };
		expect(e.lng).toBeCloseTo(A[0], 1);
		expect(e.lat).toBeCloseTo(A[1], 1);
		expect(draft()).toEqual([]);
	});

	it("does not fire for a pan", async () => {
		const onmapclick = vi.fn();
		const { drag } = await mount({ onmapclick, drawMode: polygon });
		drag(A, B);
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(onmapclick).not.toHaveBeenCalled();
	});
});

describe("drawMode", () => {
	it("adds a vertex per click and reports it", async () => {
		const onvertexadd = vi.fn();
		const { click, draft } = await mount({ drawMode: polygon, onvertexadd });
		click(A);
		await vi.waitFor(() => expect(draft()).toHaveLength(1));
		click(B);
		await vi.waitFor(() => expect(draft()).toHaveLength(2));
		expect(draft()[0]?.[0]).toBeCloseTo(A[0], 1);
		expect(draft()[1]?.[1]).toBeCloseTo(B[1], 1);
		expect(onvertexadd).toHaveBeenCalledTimes(2);
		expect(onvertexadd.mock.calls[1]?.[0]).toMatchObject({ index: 1 });
	});

	it("adds nothing when drawMode is off", async () => {
		const { click, draft } = await mount();
		click(A);
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(draft()).toEqual([]);
	});

	it("does not add a vertex for a click on a pickable object", async () => {
		const onmapclick = vi.fn();
		const layers = [
			new ScatterplotLayer({
				id: "pins",
				data: [{ xy: CENTER }],
				pickable: true,
				getPosition: (d: { xy: Pt }) => d.xy,
				radiusUnits: "pixels",
				getRadius: 30,
				getFillColor: [200, 40, 40, 255],
			}),
		];
		const onlayerhover = vi.fn();
		const { map, click, draft } = await mount({
			drawMode: polygon,
			layers,
			onmapclick,
			onlayerhover,
		});
		// Wait until the layer is drawn: it can be picked from the first frame on.
		await vi.waitFor(
			() => {
				map.getCanvas().dispatchEvent(
					new MouseEvent("mousemove", {
						bubbles: true,
						clientX: map.getCanvas().getBoundingClientRect().left + map.project(CENTER).x,
						clientY: map.getCanvas().getBoundingClientRect().top + map.project(CENTER).y,
					})
				);
				expect(onlayerhover).toHaveBeenCalledWith(expect.objectContaining({ layerId: "pins" }));
			},
			{ timeout: 10_000 }
		);
		click(CENTER);
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		// Picked: neither a vertex nor a map click. (An unpicked click would have added one.)
		expect(draft()).toEqual([]);
		expect(onmapclick).not.toHaveBeenCalled();
		click(A);
		await vi.waitFor(() => expect(draft()).toHaveLength(1));
	});

	it("does not add a vertex for a pan", async () => {
		const { drag, draft } = await mount({ drawMode: polygon });
		drag(A, B);
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(draft()).toEqual([]);
	});

	it("Escape clears the draft and calls ondrawcancel", async () => {
		const ondrawcancel = vi.fn();
		const { click, key, draft } = await mount({ drawMode: polygon, ondrawcancel });
		click(A);
		click(B);
		await vi.waitFor(() => expect(draft()).toHaveLength(2));
		key("Escape");
		await vi.waitFor(() => expect(draft()).toEqual([]));
		expect(ondrawcancel).toHaveBeenCalledTimes(1);
	});

	it("Backspace removes the last vertex, and does nothing on an empty draft", async () => {
		const { click, key, draft } = await mount({ drawMode: polygon });
		key("Backspace");
		click(A);
		click(B);
		await vi.waitFor(() => expect(draft()).toHaveLength(2));
		key("Backspace");
		await vi.waitFor(() => expect(draft()).toHaveLength(1));
		expect(draft()[0]?.[0]).toBeCloseTo(A[0], 1);
		key("Backspace");
		await vi.waitFor(() => expect(draft()).toEqual([]));
		key("Backspace");
		expect(draft()).toEqual([]);
	});

	it("ignores the keys when not drawing", async () => {
		const ondrawcancel = vi.fn();
		const { key, draft } = await mount({ ondrawcancel });
		key("Escape");
		key("Enter");
		expect(ondrawcancel).not.toHaveBeenCalled();
		expect(draft()).toEqual([]);
	});

	it("suspends double-click zoom and shows a crosshair only while drawing", async () => {
		const { map, screen } = await mount({ drawMode: polygon });
		expect(map.doubleClickZoom.isEnabled()).toBe(false);
		expect(map.getCanvas().style.cursor).toBe("crosshair");
		await screen.rerender({ drawMode: undefined });
		await vi.waitFor(() => expect(map.doubleClickZoom.isEnabled()).toBe(true));
		expect(map.getCanvas().style.cursor).not.toBe("crosshair");
	});

	it("adds a vertex at the map center with Enter (no pointer needed)", async () => {
		const { map, key, draft } = await mount({ drawMode: polygon });
		key("Enter");
		await vi.waitFor(() => expect(draft()).toHaveLength(1));
		const c = map.getCenter();
		expect(draft()[0]?.[0]).toBeCloseTo(c.lng, 4);
		expect(draft()[0]?.[1]).toBeCloseTo(c.lat, 4);
	});

	it("finishes with Shift+Enter only from three vertices", async () => {
		const ondrawfinish = vi.fn();
		const { click, key, draft } = await mount({ drawMode: polygon, ondrawfinish });
		click(A);
		click(B);
		await vi.waitFor(() => expect(draft()).toHaveLength(2));
		key("Enter", { shiftKey: true });
		expect(ondrawfinish).not.toHaveBeenCalled();
		click(C);
		await vi.waitFor(() => expect(draft()).toHaveLength(3));
		key("Enter", { shiftKey: true });
		await vi.waitFor(() => expect(ondrawfinish).toHaveBeenCalledTimes(1));
		expect(ondrawfinish.mock.calls[0]?.[0]).toHaveLength(3);
	});

	it("honors minVertices for finishing", async () => {
		const ondrawfinish = vi.fn();
		const { click, key, draft } = await mount({
			drawMode: { shape: "polygon", minVertices: 4 },
			ondrawfinish,
		});
		for (const p of [A, B, C]) click(p);
		await vi.waitFor(() => expect(draft()).toHaveLength(3));
		key("Enter", { shiftKey: true });
		expect(ondrawfinish).not.toHaveBeenCalled();
	});

	it("finishes by clicking the first vertex once there are enough", async () => {
		const ondrawfinish = vi.fn();
		const { click, draft } = await mount({ drawMode: polygon, ondrawfinish });
		click(A);
		click(B);
		click(A);
		// Two vertices only: clicking the first adds a third, it does not close.
		await vi.waitFor(() => expect(draft()).toHaveLength(3));
		expect(ondrawfinish).not.toHaveBeenCalled();
		click(A);
		await vi.waitFor(() => expect(ondrawfinish).toHaveBeenCalledTimes(1));
		expect(draft()).toHaveLength(3);
	});

	it("describes the keys to assistive technology and passes axe", async () => {
		const { map, screen } = await mount({ drawMode: polygon });
		const id = map.getCanvas().getAttribute("aria-describedby");
		expect(id).toBeTruthy();
		const hint = document.getElementById(id as string);
		expect(hint?.textContent).toContain("Escape");
		expect(hint?.textContent).toContain("Backspace");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("announces each vertex and the cancel", async () => {
		const { click, key, draft } = await mount({ drawMode: polygon });
		click(A);
		await vi.waitFor(() => expect(draft()).toHaveLength(1));
		await vi.waitFor(() =>
			expect(document.querySelector('[data-ca-announcer="polite"]')?.textContent).toContain("1")
		);
		key("Escape");
		await vi.waitFor(() =>
			expect(document.querySelector('[data-ca-announcer="polite"]')?.textContent).toContain(
				"cancelled"
			)
		);
	});

	it("draws the draft without console errors in light and dark", async () => {
		const errors: string[] = [];
		const spy = vi.spyOn(console, "error").mockImplementation((...a) => {
			errors.push(a.map(String).join(" "));
		});
		try {
			const { map, click, draft } = await mount({ drawMode: polygon });
			click(A);
			click(B);
			click(C);
			await vi.waitFor(() => expect(draft()).toHaveLength(3));
			colorScheme.setPreference("dark");
			for (let i = 0; i < 8; i++) {
				map.triggerRepaint();
				await new Promise((r) => requestAnimationFrame(() => r(null)));
			}
			expect(errors).toEqual([]);
		} finally {
			spy.mockRestore();
		}
	});
});
