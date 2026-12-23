// Records what the charts hand to ECharts: happy-dom has no canvas, so `init` is replaced by a stand-in.
import { afterAll, afterEach, spyOn } from "bun:test";
import echarts from "../../../src/lib/charts/echarts.ts";
import { render, until } from "./render.svelte.ts";

type Any = any;

export function recordCharts() {
	const options: Any[] = [];
	const handlers = new Map<string, (e: Any) => void>();
	const spy = spyOn(echarts, "init").mockImplementation(
		() =>
			({
				setOption: (o: Any) => options.push(o),
				on: (event: string, handler: (e: Any) => void) => handlers.set(event, handler),
				resize() {},
				dispose() {},
			}) as Any
	);
	afterEach(() => {
		options.length = 0;
		handlers.clear();
	});
	afterAll(() => spy.mockRestore());
	return {
		/** Forgets the options of earlier charts in the same test. */
		reset: () => void (options.length = 0),
		/** Sends an ECharts event (`mouseover`, `mouseout`) to the chart. */
		fire: (event: string, params: Any = {}) => handlers.get(event)?.(params),
		/** The last option of the only chart on the page, once it matches. */
		last: (ready: (o: Any) => unknown = () => true) =>
			until(() => {
				const o = options.at(-1);
				return o && ready(o) ? o : null;
			}),
	};
}

/** Renders a chart over `categories` and returns the view with the option it handed to ECharts. */
export async function drawChart(
	charts: ReturnType<typeof recordCharts>,
	component: Any,
	props: Record<string, unknown>,
	categories = ["a", "b"]
) {
	charts.reset();
	const view = render(component, { categories, ...props } as Any);
	return { ...view, option: await charts.last() };
}
