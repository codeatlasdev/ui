import { afterEach, describe, expect, it } from "vitest";
import { colorScheme } from "../../stores/color-scheme.svelte.js";
import type { LngLat, Ring } from "./geometry.js";
import { arcLayer, columnLayer, heatLayer, hexLayer, tripsLayer, voronoiLayer } from "./index.js";

afterEach(() => {
	document.documentElement.style.removeProperty("--t-tone");
	colorScheme.setPreference("light");
});

/** The props a deck.gl layer was made with. */
// biome-ignore lint/suspicious/noExplicitAny: deck.gl accessors are untyped here
const props = (layer: unknown) => (layer as { props: any }).props;

/** 500 points on a 25 x 20 grid around Sao Paulo, `v` is the column. */
const points = Array.from({ length: 500 }, (_, i) => ({
	lng: -46.9 + (i % 25) * 0.02,
	lat: -23.8 + Math.floor(i / 25) * 0.02,
	v: i % 25,
}));

describe("hexLayer", () => {
	it("makes H3 cells from 500 points with the mean value per cell", async () => {
		const layer = await hexLayer({
			data: points,
			position: (d) => [d.lng, d.lat],
			value: (d) => d.v,
			resolution: 7,
		});
		const cells = props(layer).data as { cell: string; value: number; count: number }[];
		expect(cells.length).toBeGreaterThan(1);
		expect(cells.length).toBeLessThan(500);
		expect(cells.reduce((n, c) => n + c.count, 0)).toBe(500);
		const mean = points.reduce((s, p) => s + p.v, 0) / points.length;
		const weighted = cells.reduce((s, c) => s + c.value * c.count, 0) / 500;
		expect(weighted).toBeCloseTo(mean, 9);
		expect(cells.every((c) => /^[0-9a-f]{15}$/.test(c.cell))).toBe(true);
	});

	it("colors a cell by its value on the token scale", async () => {
		const layer = await hexLayer({
			data: points,
			position: (d) => [d.lng, d.lat],
			value: (d) => d.v,
			token: "#336699",
		});
		const { data, getFillColor } = props(layer);
		const sorted = [...data].sort(
			(a: { value: number }, b: { value: number }) => a.value - b.value
		);
		const low = getFillColor(sorted[0]);
		const high = getFillColor(sorted.at(-1));
		expect(high.slice(0, 3)).toEqual([51, 102, 153]);
		expect(high[3]).toBe(255);
		expect(low[3]).toBeLessThan(high[3]);
		expect(low[3]).toBeGreaterThan(0);
	});

	it("uses an H3 index the data already has", async () => {
		const layer = await hexLayer({
			data: [
				{ h: "8928308280fffff", v: 2 },
				{ h: "8928308280fffff", v: 4 },
			],
			cell: (d) => d.h,
			value: (d) => d.v,
		});
		expect(props(layer).data).toMatchObject([{ cell: "8928308280fffff", value: 3, count: 2 }]);
	});

	it("changes color with the theme and keeps the layer id", async () => {
		const make = () =>
			hexLayer({
				data: points,
				position: (d) => [d.lng, d.lat],
				value: (d) => d.v,
				token: "--t-tone",
			});
		// A scheme change rewrites the tokens; the same happens to this one.
		document.documentElement.style.setProperty("--t-tone", "#ffffff");
		const light = props(await make());
		document.documentElement.style.setProperty("--t-tone", "#102030");
		const dark = props(await make());
		expect(dark.id).toBe(light.id);
		expect(dark.getFillColor(dark.data[0]).slice(0, 3)).not.toEqual(
			light.getFillColor(light.data[0]).slice(0, 3)
		);
		expect(dark.updateTriggers.getFillColor).not.toEqual(light.updateTriggers.getFillColor);
	});
});

// A concave clip, so the cut is not a plain box.
const clip: Ring = [
	[-50, -30],
	[-40, -30],
	[-40, -24],
	[-46, -24],
	[-46, -18],
	[-50, -18],
];

function inClip([x, y]: LngLat) {
	const eps = 1e-9;
	const inL = x >= -50 - eps && x <= -40 + eps && y >= -30 - eps && y <= -24 + eps;
	const inUpper = x >= -50 - eps && x <= -46 + eps && y >= -24 - eps && y <= -18 + eps;
	return inL || inUpper;
}

describe("voronoiLayer", () => {
	const sites = [
		{ n: "a", xy: [-48, -20] as LngLat },
		{ n: "b", xy: [-43, -27] as LngLat },
		{ n: "c", xy: [-48, -27] as LngLat },
		{ n: "outside", xy: [-30, -10] as LngLat },
	];

	it("cuts every cell to the clip: no vertex outside it", async () => {
		const layer = await voronoiLayer({ data: sites, position: (d) => d.xy, clip });
		const cells = props(layer).data as { site: { n: string }; polygon: Ring }[];
		expect(cells.length).toBeGreaterThanOrEqual(3);
		for (const c of cells) for (const v of c.polygon) expect(inClip(v)).toBe(true);
	});

	it("gives every site inside the clip a cell", async () => {
		const layer = await voronoiLayer({ data: sites, position: (d) => d.xy, clip });
		const names = (props(layer).data as { site: { n: string } }[]).map((c) => c.site.n);
		expect(names).toEqual(expect.arrayContaining(["a", "b", "c"]));
	});
});

describe("tripsLayer", () => {
	const trips = [
		{
			id: 1,
			route: [
				[-46, -23],
				[-45, -23],
				[-45, -22],
			] as LngLat[],
		},
	];
	const lastOf = (layer: unknown) => {
		const [item] = props(layer).data as { path: LngLat[] }[];
		return item?.path;
	};

	it("draws only the part already travelled", async () => {
		const half = await tripsLayer({ data: trips, path: (d) => d.route, currentTime: 0.25 });
		expect(lastOf(half)).toEqual([
			[-46, -23],
			[-45.5, -23],
		]);
		const full = await tripsLayer({ data: trips, path: (d) => d.route, currentTime: 1 });
		expect(lastOf(full)).toEqual(trips[0]?.route);
	});

	it("draws nothing before it starts", async () => {
		const layer = await tripsLayer({ data: trips, path: (d) => d.route, currentTime: 0 });
		expect(props(layer).data).toEqual([]);
	});

	it("shows the whole route with reduced motion, whatever the time", async () => {
		const layer = await tripsLayer({
			data: trips,
			path: (d) => d.route,
			currentTime: 0.1,
			reducedMotion: true,
		});
		expect(lastOf(layer)).toEqual(trips[0]?.route);
	});
});

describe("heatLayer", () => {
	it("is a heatmap in the token color, transparent at the low end", async () => {
		const layer = await heatLayer({
			data: points,
			position: (d) => [d.lng, d.lat],
			token: "#336699",
		});
		const { colorRange, radiusPixels } = props(layer);
		expect(radiusPixels).toBe(30);
		expect(colorRange[0][3]).toBe(0);
		expect(colorRange.at(-1)).toEqual([51, 102, 153, 255]);
	});
});

describe("arcLayer", () => {
	const flows = [
		{ from: [-46.63, -23.55] as LngLat, to: [-43.17, -22.91] as LngLat, n: 12 },
		{ from: [-49.27, -25.43] as LngLat, to: [-46.63, -23.55] as LngLat, n: 3 },
	];

	it("draws one arc per datum from the source to the target", async () => {
		const layer = await arcLayer({ data: flows, from: (d) => d.from, to: (d) => d.to });
		const p = props(layer);
		expect(p.data).toHaveLength(2);
		expect(p.getSourcePosition(flows[0])).toEqual(flows[0]?.from);
		expect(p.getTargetPosition(flows[0])).toEqual(flows[0]?.to);
	});

	it("measures the width in pixels, from a number or a function", async () => {
		const fixed = props(
			await arcLayer({ data: flows, from: (d) => d.from, to: (d) => d.to, width: 4 })
		);
		expect(fixed.widthUnits).toBe("pixels");
		expect(fixed.getWidth).toBe(4);
		const byValue = props(
			await arcLayer({ data: flows, from: (d) => d.from, to: (d) => d.to, width: (d) => d.n })
		);
		expect(byValue.getWidth(flows[0])).toBe(12);
	});

	it("fades from a faint source to a solid target in the token color", async () => {
		const p = props(
			await arcLayer({ data: flows, from: (d) => d.from, to: (d) => d.to, token: "#336699" })
		);
		expect(p.getTargetColor).toEqual([51, 102, 153, 255]);
		expect(p.getSourceColor.slice(0, 3)).toEqual([51, 102, 153]);
		expect(p.getSourceColor[3]).toBeLessThan(255);
		expect(p.getSourceColor[3]).toBeGreaterThan(0);
	});

	it("changes color with the theme and keeps the layer id", async () => {
		const make = () =>
			arcLayer({ data: flows, from: (d) => d.from, to: (d) => d.to, token: "--t-tone" });
		document.documentElement.style.setProperty("--t-tone", "#ffffff");
		const light = props(await make());
		document.documentElement.style.setProperty("--t-tone", "#102030");
		const dark = props(await make());
		expect(dark.id).toBe(light.id);
		expect(dark.getTargetColor).not.toEqual(light.getTargetColor);
		expect(dark.updateTriggers.getTargetColor).not.toEqual(light.updateTriggers.getTargetColor);
	});
});

describe("columnLayer", () => {
	const shops = [
		{ xy: [-46.63, -23.55] as LngLat, sales: 90 },
		{ xy: [-43.17, -22.91] as LngLat, sales: 30 },
		{ xy: [-49.27, -25.43] as LngLat, sales: 60 },
	];

	it("stands a column on each point, as tall as its value", async () => {
		const p = props(
			await columnLayer({ data: shops, position: (d) => d.xy, value: (d) => d.sales })
		);
		expect(p.extruded).toBe(true);
		expect(p.getPosition(shops[0])).toEqual(shops[0]?.xy);
		expect(p.getElevation(shops[0])).toBe(90);
		expect(p.getElevation(shops[1])).toBe(30);
	});

	it("scales the height and takes the radius in meters", async () => {
		const p = props(
			await columnLayer({
				data: shops,
				position: (d) => d.xy,
				value: (d) => d.sales,
				elevationScale: 500,
				radius: 8000,
			})
		);
		expect(p.elevationScale).toBe(500);
		expect(p.radius).toBe(8000);
	});

	it("colors taller columns more solid, in the token color", async () => {
		const p = props(
			await columnLayer({
				data: shops,
				position: (d) => d.xy,
				value: (d) => d.sales,
				token: "#336699",
			})
		);
		const tall = p.getFillColor(shops[0]);
		const short = p.getFillColor(shops[1]);
		expect(tall).toEqual([51, 102, 153, 255]);
		expect(short.slice(0, 3)).toEqual([51, 102, 153]);
		expect(short[3]).toBeLessThan(tall[3]);
	});

	it("changes color with the theme and keeps the layer id", async () => {
		const make = () =>
			columnLayer({
				data: shops,
				position: (d) => d.xy,
				value: (d) => d.sales,
				token: "--t-tone",
			});
		document.documentElement.style.setProperty("--t-tone", "#ffffff");
		const light = props(await make());
		document.documentElement.style.setProperty("--t-tone", "#102030");
		const dark = props(await make());
		expect(dark.id).toBe(light.id);
		expect(dark.getFillColor(shops[0])).not.toEqual(light.getFillColor(shops[0]));
		expect(dark.updateTriggers.getFillColor).not.toEqual(light.updateTriggers.getFillColor);
	});
});
