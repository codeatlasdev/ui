import { describe, expect, it } from "bun:test";
import {
	aggregateCells,
	type LngLat,
	pathProgress,
	type Ring,
	valueRange,
	voronoiCells,
} from "../../src/lib/map/layers/geometry.ts";

/** Even-odd test, enough for the simple rings used here. */
function inside(p: LngLat, ring: Ring): boolean {
	let c = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [xi, yi] = ring[i] as LngLat;
		const [xj, yj] = ring[j] as LngLat;
		if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
	}
	return c;
}

const area = (r: Ring) =>
	Math.abs(
		r.reduce((s, [x, y], i) => {
			const [nx, ny] = r[(i + 1) % r.length] as LngLat;
			return s + (x * ny - nx * y);
		}, 0) / 2
	);

describe("aggregateCells", () => {
	it("averages the value of the points that share a cell", () => {
		const data = [
			{ c: "a", v: 10 },
			{ c: "a", v: 20 },
			{ c: "b", v: 5 },
		];
		expect(
			aggregateCells(
				data,
				(d) => d.c,
				(d) => d.v
			)
		).toEqual([
			{ cell: "a", value: 15, count: 2 },
			{ cell: "b", value: 5, count: 1 },
		]);
	});

	it("keeps every point: counts add up to the input size", () => {
		const data = Array.from({ length: 500 }, (_, i) => ({ c: `c${i % 37}`, v: i }));
		const cells = aggregateCells(
			data,
			(d) => d.c,
			(d) => d.v
		);
		expect(cells).toHaveLength(37);
		expect(cells.reduce((n, c) => n + c.count, 0)).toBe(500);
	});
});

describe("valueRange", () => {
	it("returns min and max, and zeros for no cells", () => {
		expect(valueRange([{ value: 3 }, { value: -1 }, { value: 8 }])).toEqual([-1, 8]);
		expect(valueRange([])).toEqual([0, 0]);
	});
});

// A concave clip (an "L"), so a plain box would not do.
const L: Ring = [
	[0, 0],
	[10, 0],
	[10, 4],
	[4, 4],
	[4, 10],
	[0, 10],
];

describe("voronoiCells", () => {
	const sites: LngLat[] = [
		[2, 2],
		[8, 2],
		[2, 8],
		[20, 20], // far outside the clip
	];

	it("returns one cell per site, in order", () => {
		expect(voronoiCells(sites, L)).toHaveLength(sites.length);
	});

	it("never puts a vertex outside the clip", () => {
		const eps = 1e-9;
		for (const cell of voronoiCells(sites, L))
			for (const [x, y] of cell)
				expect(
					x >= -eps &&
						x <= 10 + eps &&
						y >= -eps &&
						y <= 10 + eps &&
						(inside([x, y], L) || onEdge([x, y]))
				).toBe(true);
		function onEdge([x, y]: LngLat) {
			// Vertices on the boundary of the L (the even-odd test is open there).
			return (
				(y <= eps && x >= -eps && x <= 10 + eps) ||
				(x <= eps && y >= -eps && y <= 10 + eps) ||
				(Math.abs(x - 10) <= eps && y >= -eps && y <= 4 + eps) ||
				(Math.abs(y - 4) <= eps && x >= 4 - eps && x <= 10 + eps) ||
				(Math.abs(x - 4) <= eps && y >= 4 - eps && y <= 10 + eps) ||
				(Math.abs(y - 10) <= eps && x >= -eps && x <= 4 + eps)
			);
		}
	});

	it("covers the clip: the cells add up to its area", () => {
		const total = voronoiCells(sites, L).reduce((s, c) => s + (c.length ? area(c) : 0), 0);
		expect(total).toBeCloseTo(area(L), 6);
	});

	it("gives a site outside the clip only the part of the clip nearest to it", () => {
		const cell = voronoiCells(sites, L)[3] as Ring;
		// (20,20) is nearest to nothing inside the L that (8,2) or (2,8) do not beat.
		expect(cell.length === 0 || area(cell) < area(L)).toBe(true);
	});

	it("splits two sites on the bisector", () => {
		const [a, b] = voronoiCells(
			[
				[1, 5],
				[9, 5],
			],
			[
				[0, 0],
				[10, 0],
				[10, 10],
				[0, 10],
			]
		) as [Ring, Ring];
		expect(area(a)).toBeCloseTo(50, 6);
		expect(a.every(([x]) => x <= 5 + 1e-9)).toBe(true);
		expect(b.every(([x]) => x >= 5 - 1e-9)).toBe(true);
	});

	it("falls back to the box of the sites without a clip", () => {
		const cells = voronoiCells([
			[0, 0],
			[10, 10],
		]);
		expect(cells.every((c) => c.length >= 3)).toBe(true);
	});

	it("gives a repeated site an empty cell", () => {
		const cells = voronoiCells(
			[
				[2, 2],
				[2, 2],
			],
			L
		);
		expect(cells[0]?.length).toBeGreaterThan(2);
		expect(cells[1]).toEqual([]);
	});
});

describe("pathProgress", () => {
	const path: LngLat[] = [
		[0, 0],
		[10, 0],
		[10, 10],
	];

	it("shows nothing at 0 and the whole path at 1", () => {
		expect(pathProgress(path, 0)).toEqual([]);
		expect(pathProgress(path, 1)).toEqual(path);
	});

	it("stops part-way along a segment", () => {
		expect(pathProgress(path, 0.25)).toEqual([
			[0, 0],
			[5, 0],
		]);
	});

	it("keeps the corners already passed", () => {
		expect(pathProgress(path, 0.75)).toEqual([
			[0, 0],
			[10, 0],
			[10, 5],
		]);
	});

	it("clamps progress outside 0-1", () => {
		expect(pathProgress(path, 2)).toEqual(path);
		expect(pathProgress(path, -1)).toEqual([]);
	});
});
