import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Shell from "./Shell.test.svelte";

// The shell's `context` (#1887): the sidebar shows it, and on phones the page stays the title of the
// header (the page <h1> is hidden there because the header shows it) while the context sits at the end.
const contextButton = (root: HTMLElement, scope: string) =>
	[...root.querySelectorAll(`${scope} button`)].find((b) => b.textContent?.includes("Acme Corp"));

describe("AppShell context (#1887)", () => {
	it("the sidebar shows the context", async () => {
		const { container } = render(Shell, { navigation: "sidebar", context: true });
		expect(contextButton(container, ".ca-sidenav")).toBeDefined();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("collapsed, the context in the rail keeps its name and caption", async () => {
		const { container } = render(Shell, { navigation: "sidebar", context: true, collapsed: true });
		const button = contextButton(container, ".ca-rail__top") as HTMLElement;
		const text = (attr: string) =>
			button
				.getAttribute(attr)
				?.split(" ")
				.map((id) => document.getElementById(id)?.textContent)
				.join(" ");
		// Only the mark shows there (the text is display: none), so the name cannot come from the content.
		expect(text("aria-labelledby")).toBe("Acme Corp");
		expect(text("aria-describedby")).toBe("Owner");
		// The rail only: happy-dom applies no media query, so the bottom bar (same landmark name) shows beside it.
		expect(await checkA11y(container.querySelector(".ca-rail") as Element)).toHaveNoViolations();
	});

	it.each(["sidebar", "rail"] as const)(
		"%s: the mobile header keeps the page title, the context at its end",
		(navigation) => {
			const { container } = render(Shell, { navigation, context: true });
			const header = container.querySelector(".ca-mobile-header");
			expect(header?.querySelector(".ca-mobile-header__title")?.textContent?.trim()).toBe("Deals");
			expect(contextButton(container, ".ca-mobile-header__trailing")).toBeDefined();
		}
	);
});
