import { describe, expect, it } from "bun:test";
import { componentTokens } from "../../src/lib/theme/components.ts";

describe("current place tone", () => {
	it("can be pinned either way over the theme's look", () => {
		expect(componentTokens({ shell: { tone: "brand" } })).toEqual({ "--ca-nav-brand": "100%" });
		expect(componentTokens({ shell: { tone: "neutral" } })).toEqual({ "--ca-nav-brand": "0%" });
	});
});
