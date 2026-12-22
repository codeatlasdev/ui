import { describe, expect, it } from "bun:test";
import { House } from "@lucide/svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import BottomNav from "./BottomNav.svelte";
import Shell from "./Shell.test.svelte";

const modules = [{ id: "a", label: "A", icon: House, basePath: "/a", items: [] }];
const asked = (root: HTMLElement) =>
	root.querySelector("nav.ca-bottom-nav")?.getAttribute("data-indicator");

describe("BottomNav indicator (#2340)", () => {
	it("asks for the pill", async () => {
		const { container } = render(BottomNav, { modules, indicator: "pill", activeIndex: 0 });
		expect(asked(container)).toBe("pill");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
	it("is the line by default", () => {
		const { container } = render(BottomNav, { modules });
		expect(asked(container)).toBe("line");
	});
	it("can be set from the shell", () => {
		const { container } = render(Shell, { navigation: "rail", indicator: "pill" });
		expect(asked(container)).toBe("pill");
	});
});
