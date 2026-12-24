import "../_helpers/studio-package.js";
import { describe, expect, it } from "bun:test";

const { FRESH_STATE, toThemeOptions } =
	await import("../../../../site/src/components/theme/studio-state.js");

describe("chart series of a theme with accents", () => {
	it("plots the dark brand first in dark mode", () => {
		const theme = {
			...FRESH_STATE,
			brand: "#111111",
			brandDark: "#eeeeee",
			accents: ["#c4471d"],
		};
		const preset = toThemeOptions(theme).presets![0]!;
		expect(preset.colors?.light?.series).toEqual(["#111111", "#c4471d"]);
		expect(preset.colors?.dark?.series).toEqual(["#eeeeee", "#c4471d"]);
	});
});
