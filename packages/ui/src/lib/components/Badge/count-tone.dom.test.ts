import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { componentTokens } from "../../theme/components.ts";
import Badge from "./Badge.svelte";

const classes = (color?: string) =>
	render(Badge, { count: 3, color }).container.querySelector("[role=status]")?.className ?? "";

describe("anchored count colour", () => {
	it("keeps the public brand class on a bare count, so app CSS still matches", () => {
		expect(classes()).toContain("ca-badge--brand");
		expect(classes()).toContain("ca-badge--count");
		expect(classes("error")).not.toContain("ca-badge--count");
		expect(classes("brand")).not.toContain("ca-badge--count");
	});

	it("has one theme key for the brand count", () => {
		expect(componentTokens({ badge: { countTone: "brand" } })).toEqual({
			"--ca-badge-count-brand": "100%",
		});
	});
});
