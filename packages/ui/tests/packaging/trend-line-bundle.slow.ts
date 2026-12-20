import { describe, expect, it } from "bun:test";
import { measure } from "../../scripts/size-lib.js";
import { built } from "../_helpers/dist.ts";

// #1889: a KPI trend from the root costs no chart library. Bundled the way an app's bundler does (the size
// budget's esbuild over dist), KpiCard with a TrendLine pulls nothing from the charts entry or echarts.
describe("TrendLine bundle (#1889)", () => {
	it.skipIf(!built("index.js"))("KpiCard + TrendLine bundle no charts module", async () => {
		const { modules } = await measure({
			name: "KpiCard + TrendLine",
			js: `export { KpiCard, TrendLine } from "./index.js";`,
		});
		expect(modules.some((m) => m.includes("TrendLine"))).toBe(true);
		expect(modules.filter((m) => /(^|\/)charts\/|echarts/.test(m))).toEqual([]);
	});
});
