import { describe, expect, it } from "bun:test";
import { House } from "@lucide/svelte";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import PanelNavItem from "./PanelNavItem.svelte";

describe("PanelNavItem grip as 5.2.0 passed it", () => {
	it("still draws a named handle for grip={true}", () => {
		const item = { id: "a", label: "Orders", icon: House, path: "/a" };
		const { container } = render(PanelNavItem, { item, isActive: false, href: "/a", grip: true });
		const grip = container.querySelector(".ca-nav-item__grip")!;
		expect(grip.getAttribute("aria-label")).toBe("Move Orders");
	});
});
