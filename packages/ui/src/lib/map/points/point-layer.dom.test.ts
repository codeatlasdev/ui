import { describe, expect, it } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import MapPoints from "./MapPoints.svelte";
import { pointLayer } from "./index.js";

type Venue = { id: string; name: string; at: [number, number] };
const venues: Venue[] = [
	{ id: "a", name: "Aurora Hall", at: [-46.6, -23.5] },
	{ id: "b", name: "Bela Vista", at: [-46.7, -23.6] },
];
type Layer = { props: Record<string, any> };
const layer = async (more: object = {}) =>
	(await pointLayer({
		data: venues,
		position: (v) => v.at,
		label: (v) => v.name,
		...more,
	})) as Layer;

describe("pointLayer (#2829)", () => {
	it("draws the selected point bigger with a thicker edge, and picks on click", async () => {
		const picked: string[] = [];
		const { props } = await layer({
			selected: (v: Venue) => v.id === "b",
			onselect: (v: Venue) => picked.push(v.id),
		});
		expect(props.getRadius(venues[1], { index: 1 })).toBeGreaterThan(
			props.getRadius(venues[0], { index: 0 })
		);
		expect(props.getLineWidth(venues[1], { index: 1 })).toBeGreaterThan(
			props.getLineWidth(venues[0], { index: 0 })
		);
		props.onClick({ object: venues[0] });
		expect(picked).toEqual(["a"]);
		expect(props.pickable).toBe(true);
	});

	it("lists the points for a keyboard, selecting the same ones", async () => {
		const picked: string[] = [];
		const built = await layer({
			selected: (v: Venue) => v.id === "a",
			onselect: (v: Venue) => picked.push(v.id),
		});
		const { container, getByRole } = render(MapPoints, { layer: built });
		expect(getByRole("button", { name: "Aurora Hall" }).getAttribute("aria-pressed")).toBe("true");
		await click(getByRole("button", { name: "Bela Vista" }));
		expect(picked).toEqual(["b"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
