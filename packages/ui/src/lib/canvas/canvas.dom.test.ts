import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./Canvas.test.svelte";
import type { CanvasState } from "./state.svelte.ts";

afterEach(() => mock.restore());

// happy-dom lays nothing out: the viewport is 1200×800, so three blocks (440×60 world units) would fill it at 2.4×.
const zoomOnceFitted = async (props: { fitMaxZoom?: number } = {}) => {
	spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
		new DOMRect(0, 0, 1200, 800)
	);
	const { container } = render(Harness, props);
	const out = container.querySelector("[data-testid='camera']") as HTMLElement;
	// x moves off 0 once the first view is placed.
	const [, z] = (
		await until(() => (out.textContent?.startsWith("0,") ? null : out.textContent))
	).split(",");
	return Number(z);
};

describe("Canvas fit (#1835)", () => {
	it("the first view of a small flow stops at 100%, not at maxZoom", async () => {
		expect(await zoomOnceFitted()).toBe(1);
	});

	it("fitMaxZoom moves the cap", async () => {
		expect(await zoomOnceFitted({ fitMaxZoom: 2 })).toBe(2);
	});
});

describe("Canvas fit, explicit limits (#1835)", () => {
	it("a call's minZoom wins over the cap, and its maxZoom over the default", async () => {
		spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
			new DOMRect(0, 0, 1200, 800)
		);
		const { container } = render(Harness);
		const out = container.querySelector("[data-testid='camera']") as HTMLElement;
		await until(() => (out.textContent?.startsWith("0,") ? null : true));
		const api = (
			container.querySelector("[data-testid='api']") as HTMLElement & { api: CanvasState }
		).api;
		const rect = { x: 0, y: 0, width: 4000, height: 60 };
		api.fit(rect, { minZoom: 2 });
		expect(api.o.camera().z).toBe(2);
		api.fit(undefined, { maxZoom: 3 });
		expect(api.o.camera().z).toBeCloseTo(2.509, 2);
	});
});
