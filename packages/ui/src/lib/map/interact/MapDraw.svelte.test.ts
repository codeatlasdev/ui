import { ScatterplotLayer } from "@deck.gl/layers";
import type { Map as GlMap } from "maplibre-gl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { colorScheme } from "../../stores/color-scheme.svelte.js";
import Harness from "../MapStage.test.svelte";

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
	// MapDraw wires its listeners once the map is ready: a key or click before that is lost.
	const drawing = props.draw as { active?: boolean } | undefined;
	if (drawing && drawing.active !== false)
		await vi.waitFor(() => expect(canvas.getAttribute("aria-describedby")).toBeTruthy(), {
			timeout: 10_000,
		});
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
			// `buttons: 1` is what makes the map treat it as a pan when nothing takes the press.
			canvas.dispatchEvent(new MouseEvent("mousedown", { ...at(from), buttons: 1 }));
			canvas.dispatchEvent(new MouseEvent("mousemove", { ...at(to), buttons: 1 }));
			canvas.dispatchEvent(new MouseEvent("mouseup", at(to)));
			canvas.dispatchEvent(new MouseEvent("click", at(to)));
		},
		/** Two clicks and the double-click event, as a browser sends them. */
		dblclick(lngLat: Pt) {
			const init = at(lngLat);
			for (let i = 0; i < 2; i++) {
				canvas.dispatchEvent(new MouseEvent("mousedown", init));
				canvas.dispatchEvent(new MouseEvent("mouseup", init));
				canvas.dispatchEvent(new MouseEvent("click", init));
			}
			canvas.dispatchEvent(new MouseEvent("dblclick", init));
		},
		/** One finger: `down` at `from`, `move` to `to`, `up`. */
		finger(from: Pt, to: Pt) {
			const touch = (type: string, lngLat: Pt, down = true) => {
				const init = at(lngLat);
				const t = new Touch({
					identifier: 1,
					target: canvas,
					clientX: init.clientX,
					clientY: init.clientY,
				});
				canvas.dispatchEvent(
					new TouchEvent(type, {
						bubbles: true,
						cancelable: true,
						touches: down ? [t] : [],
						targetTouches: down ? [t] : [],
						changedTouches: [t],
					})
				);
			};
			touch("touchstart", from);
			touch("touchmove", to);
			touch("touchend", to, false);
		},
		/** Where `lngLat` is on the screen, in pixels from the map's top-left. */
		px: (lngLat: Pt) => m.project(lngLat),
		key(key: string, init: KeyboardEventInit = {}) {
			// The map's own keyboard handling reads `code`/`keyCode`, not `key`.
			const keyCode = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[key];
			canvas.dispatchEvent(
				new KeyboardEvent("keydown", {
					key,
					code: key,
					keyCode,
					bubbles: true,
					cancelable: true,
					...init,
				})
			);
		},
	};
}

const polygon = {};
// Three points that are far apart on screen at zoom 4.
const A: Pt = [-50, -20];
const B: Pt = [-42, -20];
const C: Pt = [-46, -27];

describe("MapPick onmapclick", () => {
	it("reports the lng/lat of a plain click when not drawing", async () => {
		const onmapclick = vi.fn();
		const { click, draft } = await mount({ pick: { onmapclick } });
		click(A);
		await vi.waitFor(() => expect(onmapclick).toHaveBeenCalledTimes(1));
		const e = onmapclick.mock.calls[0]?.[0] as { lng: number; lat: number };
		expect(e.lng).toBeCloseTo(A[0], 1);
		expect(e.lat).toBeCloseTo(A[1], 1);
		expect(draft()).toEqual([]);
	});

	it("does not fire for a pan", async () => {
		const onmapclick = vi.fn();
		const { drag } = await mount({ pick: { onmapclick }, draw: polygon });
		drag(A, B);
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(onmapclick).not.toHaveBeenCalled();
	});
});

describe("MapDraw", () => {
	it("adds a vertex per click and reports it", async () => {
		const onvertexadd = vi.fn();
		const { click, draft } = await mount({ draw: { onvertexadd } });
		click(A);
		await vi.waitFor(() => expect(draft()).toHaveLength(1));
		click(B);
		await vi.waitFor(() => expect(draft()).toHaveLength(2));
		expect(draft()[0]?.[0]).toBeCloseTo(A[0], 1);
		expect(draft()[1]?.[1]).toBeCloseTo(B[1], 1);
		expect(onvertexadd).toHaveBeenCalledTimes(2);
		expect(onvertexadd.mock.calls[1]?.[0]).toMatchObject({ index: 1 });
	});

	it("adds nothing when the draw mode is off", async () => {
		const { click, draft } = await mount({ draw: { active: false } });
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
			draw: polygon,
			layers,
			pick: { onmapclick, onhover: onlayerhover },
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
		const { drag, draft } = await mount({ draw: polygon });
		drag(A, B);
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(draft()).toEqual([]);
	});

	it("Escape clears the draft and calls ondrawcancel", async () => {
		const ondrawcancel = vi.fn();
		const { click, key, draft } = await mount({ draw: { ondrawcancel } });
		click(A);
		click(B);
		await vi.waitFor(() => expect(draft()).toHaveLength(2));
		key("Escape");
		await vi.waitFor(() => expect(draft()).toEqual([]));
		expect(ondrawcancel).toHaveBeenCalledTimes(1);
	});

	it("Backspace removes the last vertex, and does nothing on an empty draft", async () => {
		const { click, key, draft } = await mount({ draw: polygon });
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
		const { key, draft } = await mount({ draw: { active: false, ondrawcancel } });
		key("Escape");
		key("Enter");
		expect(ondrawcancel).not.toHaveBeenCalled();
		expect(draft()).toEqual([]);
	});

	it("suspends double-click zoom and shows a crosshair only while drawing", async () => {
		const { map, screen } = await mount({ draw: polygon });
		expect(map.doubleClickZoom.isEnabled()).toBe(false);
		expect(map.getCanvas().style.cursor).toBe("crosshair");
		await screen.rerender({ draw: undefined });
		await vi.waitFor(() => expect(map.doubleClickZoom.isEnabled()).toBe(true));
		expect(map.getCanvas().style.cursor).not.toBe("crosshair");
	});

	it("adds a vertex at the map center with Enter (no pointer needed)", async () => {
		const { map, key, draft } = await mount({ draw: polygon });
		key("Enter");
		await vi.waitFor(() => expect(draft()).toHaveLength(1));
		const c = map.getCenter();
		expect(draft()[0]?.[0]).toBeCloseTo(c.lng, 4);
		expect(draft()[0]?.[1]).toBeCloseTo(c.lat, 4);
	});

	it("finishes with Shift+Enter only from three vertices", async () => {
		const ondrawfinish = vi.fn();
		const { click, key, draft } = await mount({ draw: { ondrawfinish } });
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
		const { click, key, draft } = await mount({ draw: { minVertices: 4, ondrawfinish } });
		for (const p of [A, B, C]) click(p);
		await vi.waitFor(() => expect(draft()).toHaveLength(3));
		key("Enter", { shiftKey: true });
		expect(ondrawfinish).not.toHaveBeenCalled();
	});

	it("finishes by clicking the first vertex once there are enough", async () => {
		const ondrawfinish = vi.fn();
		const { click, draft } = await mount({ draw: { ondrawfinish } });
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
		const { map, screen } = await mount({ draw: polygon });
		const id = map.getCanvas().getAttribute("aria-describedby");
		expect(id).toBeTruthy();
		const hint = document.getElementById(id as string);
		expect(hint?.textContent).toContain("Escape");
		expect(hint?.textContent).toContain("Backspace");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("announces each vertex and the cancel", async () => {
		const { click, key, draft } = await mount({ draw: polygon });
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
			const { map, click, draft } = await mount({ draw: polygon });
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

const D: Pt = [-50, -27];
const SQUARE: Pt[] = [A, B, [-42, -27], D];
const near = (p: Pt | undefined, q: Pt, digits = 1) => {
	expect(p?.[0]).toBeCloseTo(q[0], digits);
	expect(p?.[1]).toBeCloseTo(q[1], digits);
};
const live = () => document.querySelector('[data-ca-announcer="polite"]')?.textContent ?? "";

describe("MapDraw editing", () => {
	const edit = (extra: Record<string, unknown> = {}) =>
		mount({ initialDraft: SQUARE, draw: { mode: "edit", ...extra } });

	it("drags a vertex to a new place without panning the map", async () => {
		const onedit = vi.fn();
		const { drag, draft, map } = await edit({ onedit });
		const center = map.getCenter();
		drag(A, [-47, -15]);
		await vi.waitFor(() => near(draft()[0], [-47, -15]));
		expect(draft()).toHaveLength(4);
		near(draft()[1], B);
		expect(onedit).toHaveBeenCalledTimes(1);
		expect(onedit.mock.calls[0]?.[0]).toMatchObject({ type: "move", index: 0 });
		expect(map.getCenter().lng).toBeCloseTo(center.lng, 6);
	});

	it("drags a vertex with one finger", async () => {
		const onedit = vi.fn();
		const { finger, draft } = await edit({ onedit });
		finger(A, [-47, -15]);
		await vi.waitFor(() => near(draft()[0], [-47, -15]));
		expect(onedit.mock.calls.at(-1)?.[0]).toMatchObject({ type: "move", index: 0 });
	});

	it("does not report an edit for a click on a vertex that does not move it", async () => {
		const onedit = vi.fn();
		const { click, draft } = await edit({ onedit });
		click(A);
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(onedit).not.toHaveBeenCalled();
		near(draft()[0], A);
	});

	it("does not edit for a press that moves less than a few pixels", async () => {
		const onedit = vi.fn();
		const { drag, draft, map, px } = await edit({ onedit });
		const p = px(A);
		const slight = map.unproject([p.x + 1, p.y + 1]);
		drag(A, [slight.lng, slight.lat]);
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(onedit).not.toHaveBeenCalled();
		near(draft()[0], A, 6);
	});

	it("adds nothing for a click on the map in edit mode", async () => {
		const { click, draft } = await edit();
		click([-46, -23]);
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(draft()).toHaveLength(4);
	});

	it("inserts a vertex when a midpoint is dragged", async () => {
		const onedit = vi.fn();
		const { drag, draft } = await edit({ onedit });
		drag([-46, -20], [-46, -15]);
		await vi.waitFor(() => expect(draft()).toHaveLength(5));
		near(draft()[1], [-46, -15]);
		near(draft()[0], A);
		near(draft()[2], B);
		expect(onedit.mock.calls.at(-1)?.[0]).toMatchObject({ type: "insert", index: 1 });
	});

	it("removes a vertex on a double click", async () => {
		const onedit = vi.fn();
		const { dblclick, draft } = await edit({ onedit });
		dblclick(B);
		await vi.waitFor(() => expect(draft()).toHaveLength(3));
		expect(draft().some((p) => Math.abs(p[0] - B[0]) < 0.1 && Math.abs(p[1] - B[1]) < 0.1)).toBe(
			false
		);
		expect(onedit.mock.calls.at(-1)?.[0]).toMatchObject({ type: "remove", index: 1 });
	});

	it("keeps three vertices and says so", async () => {
		const { dblclick, draft } = await mount({
			initialDraft: SQUARE.slice(0, 3),
			draw: { mode: "edit" },
		});
		dblclick(B);
		await vi.waitFor(() => expect(live()).toContain("at least 3"));
		expect(draft()).toHaveLength(3);
	});

	it("selects a vertex with PageDown and PageUp, and announces it", async () => {
		const { key } = await edit();
		key("PageDown");
		await vi.waitFor(() => expect(live()).toContain("Vertex 1 of 4"));
		key("PageDown");
		await vi.waitFor(() => expect(live()).toContain("Vertex 2 of 4"));
		key("PageUp");
		key("PageUp");
		await vi.waitFor(() => expect(live()).toContain("Vertex 4 of 4"));
	});

	it("pans the map, not the polygon, with the arrow keys while no vertex is selected", async () => {
		const { key, draft, map } = await edit();
		const lng = map.getCenter().lng;
		key("ArrowRight");
		await vi.waitFor(() => expect(map.getCenter().lng).toBeGreaterThan(lng + 0.5));
		near(draft()[0], A);
	});

	it("moves the selected vertex with the arrow keys, and the map stays put", async () => {
		const { key, draft, map, px } = await edit();
		const center = map.getCenter();
		key("PageDown");
		const before = px(A);
		key("ArrowRight");
		// The move and its announcement are awaited, not given a fixed 10 frames: on a loaded machine they took
		// longer (#1560).
		await expect.poll(() => Math.round(px(draft()[0] as Pt).x - before.x)).toBe(10);
		key("ArrowDown", { shiftKey: true });
		await expect.poll(() => Math.round(px(draft()[0] as Pt).y - before.y)).toBe(1);
		await expect.poll(live).toContain("Vertex 1 moved");
		// "Stays put" needs a window: give a pan every frame it would need to show before measuring.
		for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(map.getCenter().lng).toBeCloseTo(center.lng, 6);
		expect(map.getBearing()).toBe(0);
	});

	it("inserts at the midpoint after the selected vertex with Enter", async () => {
		const { key, draft } = await edit();
		key("PageDown");
		key("Enter");
		await vi.waitFor(() => expect(draft()).toHaveLength(5));
		near(draft()[1], [-46, -20]);
		await vi.waitFor(() => expect(live()).toContain("Vertex 2 inserted"));
		key("ArrowUp");
		await vi.waitFor(() => expect((draft()[1] as Pt)[1]).toBeGreaterThan(-20));
	});

	it("removes the selected vertex with Delete or Backspace", async () => {
		const { key, draft } = await edit();
		key("PageDown");
		key("PageDown");
		key("Delete");
		await vi.waitFor(() => expect(draft()).toHaveLength(3));
		near(draft()[1], [-42, -27]);
		key("Backspace");
		await vi.waitFor(() => expect(live()).toContain("at least 3"));
		expect(draft()).toHaveLength(3);
	});

	it("Escape puts the polygon back as it was and calls ondrawcancel", async () => {
		const ondrawcancel = vi.fn();
		const { key, drag, draft } = await edit({ ondrawcancel });
		drag(A, [-47, -15]);
		await vi.waitFor(() => near(draft()[0], [-47, -15]));
		key("Escape");
		await vi.waitFor(() => near(draft()[0], A));
		expect(draft()).toHaveLength(4);
		expect(ondrawcancel).toHaveBeenCalledTimes(1);
	});

	it("Shift+Enter finishes the edit and keeps the polygon", async () => {
		const ondrawfinish = vi.fn();
		const { key, draft } = await edit({ ondrawfinish });
		key("Enter", { shiftKey: true });
		await vi.waitFor(() => expect(ondrawfinish).toHaveBeenCalledTimes(1));
		expect(ondrawfinish.mock.calls[0]?.[0]).toHaveLength(4);
		expect(draft()).toHaveLength(4);
	});

	it("describes the editing keys and passes axe", async () => {
		const { map, screen } = await edit();
		const hint = document.getElementById(map.getCanvas().getAttribute("aria-describedby") ?? "");
		expect(hint?.textContent).toContain("PageDown");
		expect(hint?.textContent).toContain("Delete");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("draws the handles without console errors in light and dark", async () => {
		const errors: string[] = [];
		const spy = vi.spyOn(console, "error").mockImplementation((...a) => {
			errors.push(a.map(String).join(" "));
		});
		try {
			const { map, key } = await edit();
			key("PageDown");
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
