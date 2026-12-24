import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { unlayer } from "../../../../tests/_helpers/css.ts";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import SettingItem from "./SettingItem.svelte";

// #2817: two buttons squeezed the title to a few letters a line.
describe("SettingItem with a wide control (#2817)", () => {
	it("keeps a floor under the text and wraps the control below it", () => {
		const children = createRawSnippet(() => ({ render: () => "<button>Preview</button>" }));
		const { container } = render(SettingItem, { label: "Lobby screen", children });
		const style = unlayer(".ca-setting-item__text");
		const text = container.querySelector(".ca-setting-item__text")!;
		expect(getComputedStyle(text.parentElement!).flexWrap).toBe("wrap");
		expect(getComputedStyle(text).flexBasis).not.toBe("0%");
		expect(text.parentElement!.contains(container.querySelector("button"))).toBe(true);
		style.remove();
	});
});
