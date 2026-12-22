import { afterEach, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { defineRoutes } from "../../utils/routes.ts";
import LargeTitleHeader from "./LargeTitleHeader.svelte";
import MobileHeader from "./MobileHeader.svelte";
import RouteHeader from "./RouteHeader.svelte";

// happy-dom does not apply rules inside `@layer`: the sheet is read without it.
const css = () =>
	readFileSync(new URL("./mobile-header-center.css", import.meta.url), "utf8").replace(
		/@layer[^;{]*;|@layer[^{]*\{|\}\s*$/g,
		""
	);
afterEach(() => document.head.querySelector("style[data-test]")?.remove());

function place(root: HTMLElement) {
	const style = document.head.appendChild(document.createElement("style"));
	style.dataset.test = "";
	style.textContent = css();
	const inner = root.querySelector(".ca-mobile-header__inner") as HTMLElement;
	const title = root.querySelector(".ca-mobile-header__title") as HTMLElement;
	return [getComputedStyle(inner).display, getComputedStyle(title).gridColumn];
}

describe("MobileHeader titleAlign (#2341)", () => {
	it("puts the title in the middle of three columns", async () => {
		const { container } = render(MobileHeader, { title: "Details", titleAlign: "center" });
		expect(place(container)).toEqual(["grid", "2"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
	it("stays start aligned by default", () => {
		const { container } = render(MobileHeader, { title: "Details" });
		expect(place(container)[0]).not.toBe("grid");
	});
	it("is forwarded by RouteHeader", () => {
		const routes = defineRoutes({ "/a": { title: "A" } });
		const { container } = render(RouteHeader, { routes, pathname: "/a", titleAlign: "center" });
		expect(place(container)).toEqual(["grid", "2"]);
	});
	it("is forwarded by LargeTitleHeader", () => {
		const { container } = render(LargeTitleHeader, { title: "A", titleAlign: "center" });
		expect(place(container)).toEqual(["grid", "2"]);
	});
});
