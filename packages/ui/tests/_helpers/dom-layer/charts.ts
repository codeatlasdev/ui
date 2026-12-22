// Records what the charts hand to ECharts: happy-dom has no canvas, so `init` is replaced by a stand-in.
import { afterAll, afterEach, spyOn } from "bun:test";
import echarts from "../../../src/lib/charts/echarts.ts";
import { until } from "./render.svelte.ts";

type Any = any;

export function recordCharts() {
	const options: Any[] = [];
	const spy = spyOn(echarts, "init").mockImplementation(
		() => ({ setOption: (o: Any) => options.push(o), resize() {}, dispose() {} }) as Any
	);
	afterEach(() => {
		options.length = 0;
	});
	afterAll(() => spy.mockRestore());
	return {
		/** The last option of the only chart on the page, once it matches. */
		last: (ready: (o: Any) => unknown = () => true) =>
			until(() => {
				const o = options.at(-1);
				return o && ready(o) ? o : null;
			}),
	};
}
