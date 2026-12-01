import { ScatterplotLayer } from "@deck.gl/layers";
import type { Map as GlMap } from "maplibre-gl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { colorScheme } from "../stores/color-scheme.svelte.js";
import Harness from "./MapStage.test.svelte";

afterEach(() => colorScheme.setPreference("light"));

const CENTER: [number, number] = [-46.6, -23.5];

async function mount(props: Record<string, unknown> = {}) {
	let map: GlMap | undefined;
	const screen = await render(Harness, { onready: (m: GlMap) => (map = m), ...props });
	await vi.waitFor(() => expect(map?.isStyleLoaded()).toBe(true), { timeout: 10_000 });
	return { screen, map: map as GlMap };
}

/** A pickable circle on the map center and a second one far away. */
const pins = () => [
	new ScatterplotLayer({
		id: "pins",
		data: [{ name: "Centro", xy: CENTER }],
		pickable: true,
		getPosition: (d: { xy: [number, number] }) => d.xy,
		radiusUnits: "pixels",
		getRadius: 30,
		getFillColor: [200, 40, 40, 255],
	}),
];

/** Mouse events on the map canvas at the screen position of `lngLat` (maplibre turns them into its own events). */
function moveTo(map: GlMap, lngLat: [number, number]) {
	const canvas = map.getCanvas();
	const rect = canvas.getBoundingClientRect();
	const p = map.project(lngLat);
	canvas.dispatchEvent(
		new MouseEvent("mousemove", {
			bubbles: true,
			clientX: rect.left + p.x,
			clientY: rect.top + p.y,
		})
	);
}

describe("MapStage picking", () => {
	it("renders the tooltip snippet next to a hovered object and hides it after", async () => {
		const { screen, map } = await mount({ layers: pins(), withTooltip: true });
		await vi.waitFor(
			() => {
				moveTo(map, CENTER);
				expect(screen.container.querySelector('[data-testid="tip"]')?.textContent).toBe("Centro");
			},
			{ timeout: 10_000 }
		);
		const tooltip = screen.container.querySelector(".ca-map__tooltip");
		expect(tooltip?.getAttribute("role")).toBe("tooltip");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await vi.waitFor(
			() => {
				moveTo(map, [CENTER[0] + 8, CENTER[1] + 8]);
				expect(screen.container.querySelector(".ca-map__tooltip")).toBeNull();
			},
			{ timeout: 10_000 }
		);
	});

	it("calls onlayerhover with the picked object and null off it", async () => {
		const onlayerhover = vi.fn();
		const { map } = await mount({ layers: pins(), onlayerhover });
		await vi.waitFor(
			() => {
				moveTo(map, CENTER);
				expect(onlayerhover).toHaveBeenCalledWith(
					expect.objectContaining({ object: { name: "Centro", xy: CENTER }, layerId: "pins" })
				);
			},
			{ timeout: 10_000 }
		);
		await vi.waitFor(
			() => {
				moveTo(map, [CENTER[0] + 8, CENTER[1] + 8]);
				expect(onlayerhover).toHaveBeenLastCalledWith(null);
			},
			{ timeout: 10_000 }
		);
	});

	it("calls onlayerclick for a click on an object, and onmapclick for a click beside it", async () => {
		const onlayerclick = vi.fn();
		const onmapclick = vi.fn();
		const onlayerhover = vi.fn();
		const { map } = await mount({ layers: pins(), onlayerclick, onmapclick, onlayerhover });
		// Wait until the layer is drawn: picking works from the first frame on.
		await vi.waitFor(
			() => {
				moveTo(map, CENTER);
				expect(onlayerhover).toHaveBeenCalledWith(expect.objectContaining({ layerId: "pins" }));
			},
			{ timeout: 10_000 }
		);
		const canvas = map.getCanvas();
		const rect = canvas.getBoundingClientRect();
		const click = (lngLat: [number, number]) => {
			const p = map.project(lngLat);
			const init = { bubbles: true, clientX: rect.left + p.x, clientY: rect.top + p.y, button: 0 };
			canvas.dispatchEvent(new MouseEvent("mousemove", init));
			canvas.dispatchEvent(new MouseEvent("mousedown", init));
			canvas.dispatchEvent(new MouseEvent("mouseup", init));
			canvas.dispatchEvent(new MouseEvent("click", init));
		};
		click(CENTER);
		await vi.waitFor(() =>
			expect(onlayerclick).toHaveBeenCalledWith(expect.objectContaining({ layerId: "pins" }))
		);
		expect(onmapclick).not.toHaveBeenCalled();
		click([CENTER[0] + 8, CENTER[1] + 8]);
		await vi.waitFor(() => expect(onmapclick).toHaveBeenCalledTimes(1));
		const { lng, lat } = (onmapclick.mock.calls[0] as [{ lng: number; lat: number }])[0];
		expect(lng).toBeCloseTo(CENTER[0] + 8, 1);
		expect(lat).toBeCloseTo(CENTER[1] + 8, 1);
	});
});

describe("MapStage root", () => {
	it("forwards data attributes, aria and class to the root", async () => {
		const { screen } = await mount({
			"data-testid": "stage",
			"data-center": "sp",
			class: "mine",
		});
		const root = screen.getByRole("region", { name: "Test map" }).element();
		expect(root.getAttribute("data-testid")).toBe("stage");
		expect(root.getAttribute("data-center")).toBe("sp");
		expect(root.classList.contains("ca-map")).toBe(true);
		expect(root.classList.contains("mine")).toBe(true);
	});

	it("keeps the engine canvas as tall as the stage despite the engine stylesheet", async () => {
		const { screen } = await mount({ height: 500 });
		const root = screen.getByRole("region", { name: "Test map" }).element();
		const canvasBox = root.querySelector(".ca-map__canvas") as HTMLElement;
		expect(getComputedStyle(canvasBox).position).toBe("absolute");
		expect(canvasBox.getBoundingClientRect().height).toBe(500);
		const engine = root.querySelector(".maplibregl-map") as HTMLElement;
		expect(engine.getBoundingClientRect().height).toBe(500);
		expect(engine.getBoundingClientRect().width).toBe(400);
	});
});

describe("MapControls position and size", () => {
	const place = async (controls: Record<string, unknown>) => {
		const { screen } = await mount({ controls });
		const root = screen.getByRole("region", { name: "Test map" }).element().getBoundingClientRect();
		const group = screen
			.getByRole("group", { name: "Map controls" })
			.element()
			.getBoundingClientRect();
		return { root, group, screen };
	};

	it("sits top-right by default", async () => {
		const { root, group } = await place({});
		expect(group.top - root.top).toBeLessThan(40);
		expect(root.right - group.right).toBeLessThan(40);
	});

	it("moves to bottom-right", async () => {
		const { root, group } = await place({ position: "bottom-right" });
		expect(root.bottom - group.bottom).toBeLessThan(40);
		expect(root.right - group.right).toBeLessThan(40);
	});

	it("moves to bottom-left", async () => {
		const { root, group } = await place({ position: "bottom-left" });
		expect(root.bottom - group.bottom).toBeLessThan(40);
		expect(group.left - root.left).toBeLessThan(40);
	});

	it("moves to top-left", async () => {
		const { root, group } = await place({ position: "top-left" });
		expect(group.top - root.top).toBeLessThan(40);
		expect(group.left - root.left).toBeLessThan(40);
	});

	it("keeps large buttons by default", async () => {
		const { screen } = await place({});
		const w = screen
			.getByRole("button", { name: "Zoom in" })
			.element()
			.getBoundingClientRect().width;
		expect(w).toBeGreaterThanOrEqual(40);
	});

	it("draws small buttons for size sm", async () => {
		const { screen } = await place({ size: "sm" });
		const w = screen
			.getByRole("button", { name: "Zoom in" })
			.element()
			.getBoundingClientRect().width;
		expect(w).toBeLessThanOrEqual(36);
	});

	it("passes axe in the bottom-right corner", async () => {
		const { screen } = await place({ position: "bottom-right", size: "sm" });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await page.viewport(1280, 720);
	});
});
