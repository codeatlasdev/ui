import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ShellLinks from "./ShellLinks.test.svelte";

// Every internal link the shell draws goes through `onNavigate` on a plain click (#1884); without `onNavigate`, or on
// a click the browser should keep (modifier, another origin), the link is the browser's.
let followed: boolean | null = null;
/** Runs after the shell's own handlers: records whether the browser would follow the link, then stops happy-dom from doing it. */
const browser = (e: Event) => {
	followed = !e.defaultPrevented;
	e.preventDefault();
};
beforeEach(() => window.addEventListener("click", browser));
afterEach(() => {
	window.removeEventListener("click", browser);
	followed = null;
});

function press(link: Element, init: MouseEventInit = {}) {
	link.dispatchEvent(
		new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init })
	);
	return followed;
}
const link = (root: HTMLElement, name: string) => {
	const a = [...root.querySelectorAll("a")].find(
		(x) => (x.getAttribute("aria-label") ?? x.textContent)?.trim() === name
	);
	if (!a) throw new Error(`no link "${name}"`);
	return a;
};

describe("AppShell links (#1884)", () => {
	it.each(["sidebar", "rail"] as const)("%s: a nav item goes through onNavigate", (navigation) => {
		const onNavigate = mock();
		const { container } = render(ShellLinks, { onNavigate, navigation });
		expect(press(link(container, "Team"))).toBe(false);
		expect(onNavigate).toHaveBeenCalledWith("/crm/team", "link");
	});

	it("a module link of the top bar goes through onNavigate as a tab", () => {
		const onNavigate = mock();
		const { container } = render(ShellLinks, { onNavigate, navigation: "top" });
		expect(press(link(container, "People"))).toBe(false);
		expect(onNavigate).toHaveBeenCalledWith("/people", "tab");
	});

	it("the brand link goes through onNavigate", () => {
		const onNavigate = mock();
		const { container } = render(ShellLinks, { onNavigate, navigation: "sidebar" });
		expect(press(link(container, "Acme"))).toBe(false);
		expect(onNavigate).toHaveBeenCalledWith("/", "link");
	});

	it("a modified click or another origin stays the browser's", () => {
		const onNavigate = mock();
		const { container } = render(ShellLinks, { onNavigate, navigation: "sidebar" });
		expect(press(link(container, "Team"), { ctrlKey: true })).toBe(true);
		expect(press(link(container, "Team"), { metaKey: true })).toBe(true);
		expect(press(link(container, "Docs"))).toBe(true);
		expect(onNavigate).not.toHaveBeenCalled();
	});

	it.each(["sidebar", "rail", "top"] as const)(
		"%s without onNavigate: every link is the browser's",
		(navigation) => {
			const { container } = render(ShellLinks, { navigation });
			const names = navigation === "top" ? ["Acme", "People"] : ["Acme", "Team"];
			expect(names.map((n) => press(link(container, n)))).toEqual([true, true]);
		}
	);
});
