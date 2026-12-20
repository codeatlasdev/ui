import { describe, expect, it } from "bun:test";
import { splitTopNav } from "../../src/lib/components/AppShell/top-split";

const flag = (primary: number[], moreOnly: number[] = []) =>
	Array.from({ length: 10 }, (_, i) => ({
		primary: primary.includes(i),
		moreOnly: moreOnly.includes(i),
	}));
const widths = Array.from({ length: 10 }, () => 100);

describe("splitTopNav (#736)", () => {
	it("shows every item before the first measurement", () => {
		const r = splitTopNav(flag([0, 1]), null, 0, 80, 0, 0);
		expect(r.shown).toHaveLength(10);
		expect(r.rest).toEqual([]);
	});

	it("keeps everything on the bar when it fits, with no More", () => {
		const r = splitTopNav(flag([]), widths, 1000, 80, 0, 0);
		expect(r.shown).toHaveLength(10);
		expect(r.rest).toEqual([]);
	});

	it("drops non-primary items from the end first, then primary ones, and reserves room for More", () => {
		// 6 primary (0-5): at 700 px the bar holds 6 items + More (80): 6 * 100 + 80 = 680.
		const r = splitTopNav(flag([0, 1, 2, 3, 4, 5]), widths, 700, 80, 0, 0);
		expect(r.shown).toEqual([0, 1, 2, 3, 4, 5]);
		expect(r.rest).toEqual([6, 7, 8, 9]);
		// 480 px: only primary items are left to drop, from the end.
		const narrow = splitTopNav(flag([0, 1, 2, 3, 4, 5]), widths, 480, 80, 0, 0);
		expect(narrow.shown).toEqual([0, 1, 2, 3]);
		expect(narrow.rest).toEqual([4, 5, 6, 7, 8, 9]);
	});

	it("keeps a moreOnly item in the menu until it is the active one", () => {
		const f = flag([0, 1, 2, 3, 4, 5], [8, 9]);
		const away = splitTopNav(f, widths, 1280, 80, 0, 0);
		expect(away.rest).toContain(8);
		expect(away.rest).toContain(9);
		const on = splitTopNav(f, widths, 1280, 80, 8, 0);
		expect(on.shown).toContain(8);
		expect(on.rest).toEqual([9]);
	});

	it("never drops the active item, however narrow the bar", () => {
		const r = splitTopNav(flag([0, 1, 2]), widths, 150, 80, 7, 0);
		expect(r.shown).toEqual([7]);
		expect(r.rest).toHaveLength(9);
	});

	it("counts the gap between items", () => {
		const r = splitTopNav(flag([]).slice(0, 3), widths.slice(0, 3), 310, 80, 0, 4);
		// 3 * 100 + 2 * 4 = 308 fits without More.
		expect(r.shown).toEqual([0, 1, 2]);
		const tight = splitTopNav(flag([]).slice(0, 3), widths.slice(0, 3), 300, 80, 0, 4);
		// 308 > 300: More (80 + 4) takes a slot: 2 items = 204 + 84 = 288.
		expect(tight.shown).toEqual([0, 1]);
		expect(tight.rest).toEqual([2]);
	});

	it("gives the same split after repeated resizes (it depends on the widths only)", () => {
		const f = flag([0, 1, 2, 3, 4, 5], [8, 9]);
		const sizes = [1280, 390, 1024, 390, 1280, 1024];
		const at = (n: number) => JSON.stringify(splitTopNav(f, widths, n, 80, 8, 0));
		const first: Record<number, string> = {};
		for (const n of sizes) {
			first[n] ??= at(n);
			expect(at(n)).toBe(first[n]);
		}
	});
});
