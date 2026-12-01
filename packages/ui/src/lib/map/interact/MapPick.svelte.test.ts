import { ScatterplotLayer } from "@deck.gl/layers";
import type { Map as GlMap } from "maplibre-gl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { colorScheme } from "../../stores/color-scheme.svelte.js";
import Harness from "../MapStage.test.svelte";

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

describe("MapPick", () => {
	it("renders the tooltip snippet next to a hovered object and hides it after", async () => {
		const { screen, map } = await mount({ layers: pins(), tooltip: true });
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
		const { map } = await mount({ layers: pins(), pick: { onhover: onlayerhover } });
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
		const { map } = await mount({
			layers: pins(),
			pick: { onclick: onlayerclick, onmapclick, onhover: onlayerhover },
		});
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

	it("waits for layers given as promises and drops the ones that resolve to null", async () => {
		const onhover = vi.fn();
		const [pin] = pins();
		const { map } = await mount({
			layers: [Promise.resolve(pin), Promise.resolve(null)],
			pick: { onhover },
		});
		await vi.waitFor(
			() => {
				moveTo(map, CENTER);
				expect(onhover).toHaveBeenCalledWith(expect.objectContaining({ layerId: "pins" }));
			},
			{ timeout: 10_000 }
		);
	});
});
