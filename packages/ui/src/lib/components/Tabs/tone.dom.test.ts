import { describe, expect, it } from "bun:test";
import { componentTokens } from "../../theme/components.ts";

describe("selected tab and segment tone", () => {
	it("has one theme key each for the brand look", () => {
		expect(componentTokens({ tabs: { tone: "brand" }, segmented: { tone: "brand" } })).toEqual({
			"--ca-tabs-brand": "100%",
			"--ca-seg-brand": "100%",
		});
		expect(componentTokens({ tabs: { tone: "neutral" } })).toEqual({ "--ca-tabs-brand": "0%" });
	});
});
