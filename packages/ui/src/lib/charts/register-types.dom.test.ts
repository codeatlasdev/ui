import { describe, expect, it, mock } from "bun:test";
import { register, withTypes } from "./echarts.js";

// #2687: a series type loads when an option names it.
describe("chart series types", () => {
	it("are registered once, and then draw at once", async () => {
		const option = { series: [{ type: "gauge" }, { type: "gauge" }] };
		await register(option);
		expect(register(option)).toBeUndefined();
		const draw = mock();
		withTypes(option, draw);
		expect(draw).toHaveBeenCalledTimes(1);
	});

	it("ignore a series type the library does not draw", () => {
		expect(register({ series: [{ type: "liquid" }] })).toBeUndefined();
	});
});
