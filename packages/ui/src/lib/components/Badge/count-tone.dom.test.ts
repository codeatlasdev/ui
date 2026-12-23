import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { componentTokens } from "../../theme/components.ts";
import Badge from "./Badge.svelte";

const classes = (color?: string) =>
	render(Badge, { count: 3, color }).container.querySelector("[role=status]")?.className ?? "";

describe("anchored count colour", () => {
	it("is not the brand unless asked", () => {
		expect(classes()).not.toContain("ca-badge--brand");
		expect(classes("error")).toContain("ca-badge--error");
		expect(classes("brand")).toContain("ca-badge--brand");
	});

	it("has one theme key for the brand count", () => {
		expect(componentTokens({ badge: { countTone: "brand" } })).toEqual({
			"--ca-badge-count-brand": "100%",
		});
	});
});
