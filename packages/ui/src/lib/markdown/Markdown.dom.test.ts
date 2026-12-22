import { beforeEach, describe, expect, it } from "bun:test";
import { checkA11y, render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Markdown from "./Markdown.svelte";
import Harness from "./Markdown.test.svelte";

const links = (c: Element) => [...c.querySelectorAll("a")];

// #2317: an app draws its own link and keeps the safe parser.
describe("Markdown links (#2317)", () => {
	beforeEach(() => {
		(window as unknown as { happyDOM: { setURL(u: string): void } }).happyDOM.setURL(
			"https://app.test/chat"
		);
	});

	it("the link snippet draws every link, with the safe href", async () => {
		const { container } = render(Harness, {
			source: "[a](/one) <https://b.test/two> and https://c.test/three",
		} as never);
		expect(links(container).map((a) => [a.className, a.getAttribute("href")])).toEqual([
			["chip", "/one"],
			["chip", "https://b.test/two"],
			["chip", "https://c.test/three"],
		]);
		expect(links(container)[0].textContent).toBe("a");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("an unsafe or unfinished destination never reaches the snippet", () => {
		const { container } = render(Harness, {
			source: "[x](javascript:alert(1)) [y](data:text/html,1)\n\n[z](https://z.te",
			streaming: true,
		} as never);
		expect(links(container)).toEqual([]);
		expect(container.textContent).toContain("z");
	});

	it("an absolute URL of this origin opens in the same tab", async () => {
		const source = "[a](https://app.test/x) [b](//app.test/y) [c](https://app.test.evil.test/z)";
		const { container } = render(Markdown, { source } as never);
		await until(() => !links(container)[0].hasAttribute("target"));
		expect(links(container).map((a) => a.getAttribute("target"))).toEqual([null, null, "_blank"]);
		const custom = render(Harness, { source } as never).container;
		await until(() => links(custom)[0].dataset.external === "false");
		expect(links(custom).map((a) => a.dataset.external)).toEqual(["false", "false", "true"]);
	});
});
