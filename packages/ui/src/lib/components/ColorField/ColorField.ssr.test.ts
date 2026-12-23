import { describe, expect, it } from "bun:test";
import { render } from "svelte/server";
import ColorField from "./ColorField.svelte";

describe("ColorField on the server (#2789)", () => {
	it("sends the native picker with no value for hydration to empty", () => {
		// Svelte takes the `value` attribute off while it hydrates, and Chrome reports an empty colour in the console.
		const { body } = render(ColorField, { props: { label: "Brand", value: "#0f766e" } });
		const picker = body.match(/<input[^>]*type="color"[^>]*>/)?.[0];
		expect(picker).toBeDefined();
		expect(picker).not.toContain("value=");
	});
});
