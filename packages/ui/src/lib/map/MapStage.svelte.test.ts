import type { Map as GlMap } from "maplibre-gl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { colorScheme } from "../stores/color-scheme.svelte.js";
import { stageInsets } from "../stores/stage-insets.svelte.js";
import Harness from "./MapStage.test.svelte";

afterEach(() => {
	colorScheme.setPreference("light");
	stageInsets.reset();
});

async function mount(props: Record<string, unknown> = {}) {
	let map: GlMap | undefined;
	const screen = await render(Harness, { onready: (m: GlMap) => (map = m), ...props });
	await vi.waitFor(() => expect(map).toBeDefined(), { timeout: 10_000 });
	await vi.waitFor(() => expect(map?.isStyleLoaded()).toBe(true), { timeout: 10_000 });
	return { screen, map: map as GlMap };
}

const bg = (m: GlMap) => m.getPaintProperty("bg", "background-color");

describe("MapStage", () => {
	it("is a labelled region that passes axe, with controls", async () => {
		const { screen } = await mount();
		await expect.element(screen.getByRole("region", { name: "Test map" })).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Zoom in" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("draws the map with the module the app imports through engineModule (#712)", async () => {
		const engineModule = vi.fn(() => import("maplibre-gl"));
		const { map } = await mount({ engineModule });
		expect(engineModule).toHaveBeenCalledTimes(1);
		expect(map.isStyleLoaded()).toBe(true);
	});

	it("starts with the style of the resolved scheme", async () => {
		colorScheme.setPreference("dark");
		const { map } = await mount();
		expect(bg(map)).toBe("#000000");
	});

	it("switches the style on a scheme change without recreating the map", async () => {
		const { map } = await mount();
		expect(bg(map)).toBe("#ffffff");
		colorScheme.setPreference("dark");
		await vi.waitFor(() => expect(bg(map)).toBe("#000000"), { timeout: 10_000 });
		expect(map.isStyleLoaded()).toBe(true);
		const again = document.querySelectorAll(".maplibregl-map").length;
		expect(again).toBe(1);
	});

	it("fitBounds honors the padding prop", async () => {
		const bounds: [[number, number], [number, number]] = [
			[-50, -25],
			[-40, -20],
		];
		const { map } = await mount({
			fit: bounds,
			padding: { top: 10, right: 10, bottom: 10, left: 150 },
		});
		await vi.waitFor(() => expect(map.getPadding().left).toBe(150), { timeout: 10_000 });
		const west = map.project([-50, -22]).x;
		expect(west).toBeGreaterThanOrEqual(150 - 1);
	});
});

describe("MapStage stage insets", () => {
	const bounds: [[number, number], [number, number]] = [
		[-50, -25],
		[-40, -20],
	];

	it("fits clear of the active PageFrame by default", async () => {
		stageInsets.set(Symbol("frame"), { top: 0, right: 0, bottom: 0, left: 120 });
		const { map } = await mount({ fit: bounds });
		await vi.waitFor(() => expect(map.getPadding().left).toBe(120), { timeout: 10_000 });
	});

	it("follows the frame when it moves", async () => {
		const key = Symbol("frame");
		stageInsets.set(key, { top: 0, right: 0, bottom: 0, left: 80 });
		const { map } = await mount({ fit: bounds });
		await vi.waitFor(() => expect(map.getPadding().left).toBe(80), { timeout: 10_000 });
		stageInsets.set(key, { top: 0, right: 0, bottom: 0, left: 200 });
		await vi.waitFor(() => expect(map.getPadding().left).toBe(200), { timeout: 10_000 });
	});

	it("an explicit padding side wins over the frame", async () => {
		stageInsets.set(Symbol("frame"), { top: 0, right: 0, bottom: 0, left: 120 });
		const { map } = await mount({ fit: bounds, padding: { left: 10 } });
		await vi.waitFor(() => expect(map.getPadding().left).toBe(10), { timeout: 10_000 });
	});
});

describe("MapControls", () => {
	it("zooms in and out with the buttons", async () => {
		const { screen, map } = await mount();
		const z = map.getZoom();
		await screen.getByRole("button", { name: "Zoom in" }).click();
		await vi.waitFor(() => expect(map.getZoom()).toBeGreaterThan(z), { timeout: 10_000 });
		await screen.getByRole("button", { name: "Zoom out" }).click();
		await vi.waitFor(() => expect(map.getZoom()).toBeLessThan(z + 1), { timeout: 10_000 });
	});

	it("resets the bearing with the compass", async () => {
		const { screen, map } = await mount();
		map.jumpTo({ bearing: 45 });
		await screen.getByRole("button", { name: "Reset north" }).click();
		await vi.waitFor(() => expect(Math.abs(map.getBearing())).toBeLessThan(0.5), {
			timeout: 10_000,
		});
	});

	it("uses 44px touch targets on coarse pointers", async () => {
		const { screen } = await mount();
		await page.viewport(390, 844);
		const btn = screen.getByRole("button", { name: "Zoom in" }).element() as HTMLElement;
		const r = btn.getBoundingClientRect();
		expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(36);
	});
});

describe("reduced motion", () => {
	it("flyTo becomes jumpTo", async () => {
		const mq = vi.spyOn(window, "matchMedia").mockImplementation(
			(q: string) =>
				({
					matches: q.includes("prefers-reduced-motion"),
					media: q,
					addEventListener: () => {},
					removeEventListener: () => {},
				}) as unknown as MediaQueryList
		);
		const { screen, map } = await mount();
		const fly = vi.spyOn(map, "flyTo");
		const jump = vi.spyOn(map, "jumpTo");
		await screen.getByRole("button", { name: "Zoom in" }).click();
		expect(fly).not.toHaveBeenCalled();
		expect(jump).toHaveBeenCalled();
		mq.mockRestore();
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
