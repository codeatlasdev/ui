import { describe, expect, it } from "bun:test";
import { defineTheme, presetTokens } from "../../src/lib/theme/define.ts";

const tokens = (colors: Record<string, string>) =>
	presetTokens(
		defineTheme({
			presets: [{ id: "t", color: "#d9480f", colors: { light: colors } }],
		}).presets.find((p) => p.id === "t")!
	).light;

describe("theme highlight", () => {
	it("leaves the row neutral when the theme sets nothing", () => {
		expect(tokens({ focusRing: "#d9480f" })["--ca-highlight-bg"]).toBeUndefined();
	});

	it("gives a solid highlight a readable label by itself", () => {
		const t = tokens({ highlight: "#1d4ed8" });
		expect(t["--ca-highlight-bg"]).toBe("#1d4ed8");
		expect(t["--ca-highlight-fg"]).toBe("oklch(1 0 0)");
		expect(t["--ca-highlight-danger"]).toBe(t["--ca-highlight-fg"]);
	});

	it("keeps the page's text on a translucent highlight", () => {
		const t = tokens({ highlight: "oklch(0.5 0.1 200 / 0.1)" });
		expect(t["--ca-highlight-fg"]).toBe("var(--ca-text-primary)");
	});
});
