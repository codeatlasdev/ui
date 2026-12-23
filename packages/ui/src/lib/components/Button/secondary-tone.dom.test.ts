import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { componentTokens } from "../../theme/components.ts";
import Button from "./Button.svelte";

const classes = (props: Record<string, unknown>) =>
	render(Button, props).container.querySelector("button")?.className ?? "";

describe("outlined and ghost tone", () => {
	it("is brand only when asked", () => {
		for (const variant of ["outlined", "ghost"]) {
			expect(classes({ variant })).not.toContain("ca-btn--brand");
			expect(classes({ variant, tone: "brand" })).toContain("ca-btn--brand");
		}
	});

	it("has one theme key for the brand look", () => {
		expect(componentTokens({ button: { tone: "brand" } })).toEqual({
			"--ca-btn-secondary-brand": "100%",
		});
		expect(componentTokens({ button: { tone: "neutral" } })).toEqual({
			"--ca-btn-secondary-brand": "0%",
		});
	});
});
