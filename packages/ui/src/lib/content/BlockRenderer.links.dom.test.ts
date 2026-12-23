import { describe, expect, it } from "bun:test";
import { checkA11y, render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import BlockRenderer from "./BlockRenderer.svelte";

describe("BlockRenderer links and strikethrough (#2317, #2321)", () => {
	it("keeps this origin in the tab and draws ~~strike~~", async () => {
		(window as unknown as { happyDOM: { setURL(u: string): void } }).happyDOM.setURL(
			"https://app.test/page"
		);
		const { container } = render(BlockRenderer, {
			blocks: [
				{
					id: "p",
					type: "paragraph",
					text: "~~old~~ [in](https://app.test/x) [out](https://b.test)",
				},
				{ id: "l", type: "product-link", url: "https://app.test/y", label: "Block link" },
			],
		} as never);
		const targets = () => [...container.querySelectorAll("a")].map((a) => a.getAttribute("target"));
		await until(() => targets()[0] === null);
		expect(targets()).toEqual([null, "_blank", null]);
		expect(container.querySelector("del")?.textContent).toBe("old");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
