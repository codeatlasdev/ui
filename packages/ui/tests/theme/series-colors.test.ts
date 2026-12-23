import { describe, expect, it } from "bun:test";
import { presetTokens } from "../../src/lib/theme/define.js";

const acme = (colors: object) => presetTokens({ id: "acme", color: "#2563eb", colors });
const ramp = (tokens: Record<string, string>): (string | undefined)[] =>
	Array.from({ length: 8 }, (_, i) => tokens[`--ca-chart-${i + 1}`]);

describe("series colours of a preset (#2400)", () => {
	it("are the chart ramp of their scheme", () => {
		const { light, dark } = acme({
			light: { series: ["#2563eb", "#0f766e"] },
			dark: { series: ["#60a5fa"] },
		});
		expect(ramp(light).slice(0, 3)).toEqual(["#2563eb", "#0f766e", undefined]);
		// A slot only the other scheme sets is reset, or its colour would carry over in the cascade.
		expect(ramp(dark).slice(0, 3)).toEqual(["#60a5fa", "initial", undefined]);
	});

	it("add nothing without the option", () => {
		const { light, dark } = acme({ light: { brand: "#2563eb" } });
		expect([...ramp(light), ...ramp(dark)].filter(Boolean)).toEqual([]);
	});

	it("say what is wrong with a list the ramp cannot take", () => {
		expect(() => acme({ light: { series: Array(9).fill("#000000") } })).toThrow("at most 8");
		expect(() => acme({ dark: { series: ["red;}"] } })).toThrow("colors.dark.series.0");
	});

	it("a dark brand reaches the charts in dark", () => {
		const { dark } = acme({ dark: { brand: "#60a5fa" } });
		expect(dark["--ca-chart-brand"]).toBe("#60a5fa");
	});

	it("a light brand stays out of the charts in dark", () => {
		const { light, dark } = acme({ light: { brand: "#1e3a8a" } });
		expect(light["--ca-chart-brand"]).toBe("#1e3a8a");
		expect(dark["--ca-chart-brand"]).toBe("#2563eb");
	});
});
