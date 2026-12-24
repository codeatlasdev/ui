import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { warnPresetContrast } from "../../src/lib/theme/contrast-warn.ts";
import { presetContrastIssues } from "../../src/lib/theme/contrast.ts";
import { defineTheme, type ThemeDefinition } from "../../src/lib/theme/define.ts";

// #2424: tools load the config more than once, and each load printed every pair again, burying the type errors.
const theme = (
	extra: Partial<ThemeDefinition> = {},
	label = "#777777"
): Partial<ThemeDefinition> => ({
	presets: [
		{
			id: "acme",
			color: "#2563eb",
			colors: { light: { brandFill: "#888888", brandContrast: label } },
		},
	],
	defaultPreset: "acme",
	...extra,
});
const warn = spyOn(console, "warn").mockImplementation(() => {});
afterEach(() => warn.mockClear());

describe("contrast warnings (#2424)", () => {
	it("prints one line per process for the same findings, pointing at theme check", () => {
		for (let i = 0; i < 3; i++) warnPresetContrast(defineTheme(theme()), "caThemePlugin");
		expect(warn).toHaveBeenCalledTimes(1);
		const line = String(warn.mock.calls[0]?.[0]);
		expect(line.trim().split("\n").length).toBeLessThanOrEqual(2);
		expect(line).toContain("codeatlas-ui theme check");
		expect(line).toContain("acme/light/brandContrast");
	});

	it("is silent for an accepted pair, which theme check still lists", async () => {
		const accepted = theme({ acceptedContrast: ["acme/light/brandContrast"] }, "#666666");
		warnPresetContrast(defineTheme(accepted), "caThemePlugin");
		expect(warn).not.toHaveBeenCalled();
		expect(presetContrastIssues(defineTheme(accepted)).map((i) => i.pair)).toEqual([
			"acme/light/brandContrast",
		]);
		expect(() =>
			warnPresetContrast(defineTheme({ ...accepted, contrast: "error" }), "x")
		).not.toThrow();
	});
});
