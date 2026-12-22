import { describe, expect, it } from "bun:test";
import { byRole, checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Shell from "./Shell.test.svelte";

// #2238: the same snippets sit in the open sidebar, in the 52px rail and in the mobile header, and were not told.
const told = (root: HTMLElement, scope: string) =>
	Object.fromEntries(
		[...root.querySelectorAll<HTMLElement>(`${scope} [data-slot]`)].map((el) => [
			el.dataset.slot,
			el.textContent,
		])
	);

describe("AppShell slots know the state of the bar (#2238)", () => {
	it("open sidebar: not collapsed", () => {
		const { container } = render(Shell, { navigation: "sidebar", slots: true });
		expect(told(container, ".ca-sidenav")).toEqual({
			brand: "false",
			context: "false",
			top: "false",
			bottom: "false",
		});
	});

	it("collapsed sidebar and rail: collapsed", () => {
		const closed = render(Shell, { navigation: "sidebar", slots: true, collapsed: true });
		expect(told(closed.container, ".ca-rail")).toEqual({
			brand: "true",
			context: "true",
			top: "true",
			bottom: "true",
		});
		const rail = render(Shell, { navigation: "rail", slots: true });
		expect(told(rail.container, ".ca-rail")).toEqual({
			brand: "true",
			top: "true",
			bottom: "true",
		});
	});

	it("a sidebar of the app's own that passes nothing: the state of the shell", () => {
		for (const collapsed of [false, true]) {
			const { container, unmount } = render(Shell, {
				navigation: "sidebar",
				ownSidebar: true,
				slots: true,
				collapsed,
			});
			const all = String(collapsed);
			expect(told(container, ".own-sidebar")).toEqual({
				brand: all,
				context: all,
				top: all,
				bottom: all,
			});
			unmount();
		}
	});

	it("mobile header: not collapsed", () => {
		const { container } = render(Shell, { navigation: "sidebar", slots: true, collapsed: true });
		expect(told(container, ".ca-mobile-header")).toEqual({ brand: "false", context: "false" });
	});

	it("the search trigger keeps its name where only its icon shows", async () => {
		const { container } = render(Shell, { navigation: "sidebar", slots: true, collapsed: true });
		const top = container.querySelector(".ca-rail__top") as HTMLElement;
		const trigger = byRole(top, "button", { name: "Search", exact: true });
		// The name is a reference: in the rail the label is `display: none`, and content would name nothing.
		expect(
			document.getElementById(trigger.getAttribute("aria-labelledby") ?? "")?.textContent
		).toBe("Search");
		expect(await checkA11y(container.querySelector(".ca-rail") as Element)).toHaveNoViolations();
	});
});
