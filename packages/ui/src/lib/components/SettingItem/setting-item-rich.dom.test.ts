import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import SettingItemRich from "./SettingItemRich.test.svelte";

// #2391: a badge inside the title of a row.
describe("SettingItem label and description snippets", () => {
	it("render in the row text, and name the row", async () => {
		const screen = render(SettingItemRich, {});
		const { container } = screen;
		expect(container.querySelector(".ca-setting-item__label [data-testid=badge]")).not.toBeNull();
		expect(container.querySelector(".ca-setting-item__desc strong")?.textContent).toBe("monthly");
		expect(screen.getByRole("link", { name: /Plan Active\s*Renews monthly/ })).not.toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
