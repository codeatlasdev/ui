import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { componentTokens } from "../../theme/components.ts";
import Avatar from "./Avatar.svelte";

const style = (tone?: "neutral" | "palette") =>
	render(Avatar, { alt: "Ana Lima", tone })
		.container.querySelector(".ca-avatar")
		?.getAttribute("style") ?? "";

describe("Avatar tone", () => {
	it("leaves the hue to the theme unless the call names one", () => {
		expect(style()).not.toContain("--av-bg:");
		expect(style()).toContain("--av-pal-bg:");
		expect(style("palette")).toContain("--av-bg:");
	});

	it("has one theme key for the palette", () => {
		expect(componentTokens({ avatar: { tone: "palette" } })).toEqual({
			"--ca-avatar-palette": "100%",
		});
	});
});
