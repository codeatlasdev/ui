import { describe, expect, it } from "bun:test";
import { gaugeLayout } from "../../src/lib/charts/gauge-layout";

// A card of a phone, a column of three gauges, and a wide dashboard.
const widths = [110, 150, 340, 800];
const heights = [96, 140, 200, 280, 400];
const cases = widths.flatMap((w) => heights.map((h) => [w, h] as const));

describe("gaugeLayout: the value is readable at every size", () => {
	it.each(cases)("arc %ix%i: text in the box, clear of the needle", (w, h) => {
		const g = gaugeLayout(w, h, { ring: false, chars: 4, label: true });
		const top = g.cy + g.valueY - g.valueSize / 2;
		const bottom = g.cy + g.labelY + g.labelSize / 2;
		expect(g.cy - g.radius).toBeGreaterThanOrEqual(0);
		expect(bottom).toBeLessThanOrEqual(h);
		expect(g.valueSize).toBeGreaterThanOrEqual(14);
		// The value ends above the label.
		expect(g.cy + g.valueY + g.valueSize / 2).toBeLessThanOrEqual(
			g.cy + g.labelY - g.labelSize / 2
		);
		// It fits between the two ends of the arc.
		expect(g.valueSize * 0.6 * 4).toBeLessThanOrEqual(2 * (g.radius - g.track));
		// The needle swings 20 degrees under the hub: where there is one, the value is under all of it.
		if (g.needle) {
			const reach = g.valueSize * 1.2 * Math.tan((20 * Math.PI) / 180);
			expect(top).toBeGreaterThanOrEqual(g.cy + Math.max(6, reach));
		}
	});

	it.each(cases)("ring %ix%i: the value fits inside the ring", (w, h) => {
		const g = gaugeLayout(w, h, { ring: true, chars: 4, label: true });
		expect(g.radius * 2).toBeLessThanOrEqual(Math.min(w, h));
		expect(Math.hypot(g.valueSize * 1.2, g.valueSize / 2)).toBeLessThanOrEqual(g.radius - g.track);
		expect(g.cy + g.valueY + g.valueSize / 2).toBeLessThanOrEqual(
			g.cy + g.labelY - g.labelSize / 2
		);
	});

	it("drops the needle where the value would sit on it, and keeps it where there is room", () => {
		expect(gaugeLayout(150, 96, { ring: false, chars: 4, label: true }).needle).toBe(false);
		expect(gaugeLayout(340, 280, { ring: false, chars: 4, label: true }).needle).toBe(true);
	});

	it("a long value is drawn smaller, not over the arc", () => {
		const g = gaugeLayout(150, 140, { ring: false, chars: 10, label: false });
		expect(g.valueSize * 0.6 * 10).toBeLessThanOrEqual(2 * (g.radius - g.track));
	});
});
