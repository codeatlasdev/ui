import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { subordinate } from "../../../../site/src/components/gallery/subordinate.ts";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

const level = (el: Element | null) =>
	`${el?.getAttribute("role")} ${el?.getAttribute("aria-level")}`;

describe("a demo that holds a whole page", () => {
	it("gives the page no second title and no second main, early or late", async () => {
		document.body.innerHTML = `<h1 id="t">Item</h1><div id="stage"><main id="main"><h1 id="a">A</h1></main></div>`;
		const stage = document.getElementById("stage") as HTMLElement;
		const stop = subordinate(stage);
		expect(level(document.getElementById("a"))).toBe("heading 2");
		expect(stage.querySelector("main")?.getAttribute("role")).toBe("group");
		expect(stage.querySelector("#main")).toBeNull();
		const { promise, resolve } = Promise.withResolvers<unknown>();
		new MutationObserver(resolve).observe(stage, {
			subtree: true,
			attributeFilter: ["aria-level"],
		});
		stage.insertAdjacentHTML("beforeend", `<section><h1 id="late">B</h1></section>`);
		await promise;
		expect(level(document.getElementById("late"))).toBe("heading 2");
		expect(document.getElementById("t")?.hasAttribute("aria-level")).toBe(false);
		stop();
	});
});
