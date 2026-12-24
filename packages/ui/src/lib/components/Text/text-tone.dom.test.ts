import { describe, expect, it } from "bun:test";
import { fileSheet, unlayer } from "../../../../tests/_helpers/css.ts";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Text from "./Text.svelte";

// The tone rules live in their own sheet: they have to beat the role's `color: inherit` even when it loads after.
describe("Text tone (#2483)", () => {
	it("colours the text whichever sheet loads last", () => {
		const { container } = render(Text, { tone: "muted" });
		const first = fileSheet(new URL("./typography.css", import.meta.url));
		const later = unlayer(".ca-text-body");
		document.documentElement.style.setProperty("--ca-text-secondary", "rgb(1, 2, 3)");
		expect(getComputedStyle(container.querySelector(".ca-text")!).color).toBe("rgb(1, 2, 3)");
		document.documentElement.removeAttribute("style");
		first.remove();
		later.remove();
	});
});
