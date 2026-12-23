import * as e from "echarts";
const c = e.init(null, null, { renderer: "svg", ssr: true, width: 400, height: 300 });
c.setOption({
	animation: false,
	xAxis: { type: "category", data: ["a"] },
	yAxis: { type: "value", min: 1, max: 5, interval: 1 },
	series: [{ type: "line", data: [3] }],
});
console.log([...c.renderToSVGString().matchAll(/>([^<]+)<\/text>/g)].map((m) => m[1]));
