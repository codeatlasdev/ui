import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Shell from "../components/AppShell/Shell.test.svelte";
import Breadcrumb from "../components/Breadcrumb/Breadcrumb.svelte";
import Button from "../components/Button/Button.svelte";
import IconButton from "../components/Button/IconButton.svelte";
import Card from "../components/Card/Card.svelte";
import LinkCard from "../components/Docs/LinkCard.svelte";
import PageShell from "../components/PageShell/PageShell.svelte";
import { setRouter } from "./route-link.ts";

// #1885: an app without SvelteKit sets its router once, and every internal link the kit draws goes through it on a
// plain click, instead of reloading the document. A modified click, a new tab or another origin stays the browser's.
let followed: boolean | null = null;
/** Runs after the component's own handlers: whether the browser would follow the link; then happy-dom does not. */
const browser = (e: Event) => {
	followed = !e.defaultPrevented;
	e.preventDefault();
};
const navigate = mock();
beforeEach(() => {
	window.addEventListener("click", browser);
	setRouter({ navigate });
});
afterEach(() => {
	window.removeEventListener("click", browser);
	setRouter(null);
	navigate.mockClear();
	followed = null;
});

function press(a: Element | null, init: MouseEventInit = {}) {
	if (!a) throw new Error("no link");
	a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init }));
	return followed;
}

describe("setRouter (#1885)", () => {
	it.each([
		["Button href", () => render(Button, { href: "/a" })],
		["IconButton href", () => render(IconButton, { href: "/a", "aria-label": "Open" })],
		["Card href", () => render(Card, { href: "/a", title: "A" })],
		["LinkCard", () => render(LinkCard, { href: "/a", title: "A" })],
		[
			"Breadcrumb",
			() => render(Breadcrumb, { items: [{ label: "A", href: "/a" }, { label: "B" }] }),
		],
		["PageShell backHref", () => render(PageShell, { title: "B", backHref: "/a" })],
	])("%s: a plain click goes to the router", (_name, mount) => {
		const { container } = mount();
		expect(press(container.querySelector('a[href="/a"]'))).toBe(false);
		expect(navigate).toHaveBeenCalledWith("/a");
	});

	it("a shell link with no onNavigate goes to the router; onNavigate still wins", () => {
		const team = (root: HTMLElement) =>
			[...root.querySelectorAll("a")].find((a) => a.textContent?.trim() === "Team") ?? null;
		expect(press(team(render(Shell, { navigation: "sidebar" }).container))).toBe(false);
		expect(navigate).toHaveBeenCalledWith("/crm/team");
		const onNavigate = mock();
		navigate.mockClear();
		press(team(render(Shell, { navigation: "sidebar", onNavigate }).container));
		expect(onNavigate).toHaveBeenCalledWith("/crm/team", "link");
		expect(navigate).not.toHaveBeenCalled();
	});

	it("a modified click, a new tab, a download or another origin stays the browser's", () => {
		const a = (props: Record<string, unknown>) =>
			render(Button, { href: "/a", ...props }).container.querySelector("a");
		expect(press(a({}), { metaKey: true })).toBe(true);
		expect(press(a({}), { ctrlKey: true })).toBe(true);
		expect(press(a({ target: "_blank" }))).toBe(true);
		expect(press(a({ download: "" }))).toBe(true);
		expect(
			press(render(Button, { href: "https://other.test/a" }).container.querySelector("a"))
		).toBe(true);
		expect(navigate).not.toHaveBeenCalled();
	});

	it("without a router every link is the browser's, and the app's own onclick can keep it", () => {
		setRouter(null);
		expect(press(render(Button, { href: "/a" }).container.querySelector("a"))).toBe(true);
		setRouter({ navigate });
		const onclick = (e: MouseEvent) => e.preventDefault();
		expect(press(render(Button, { href: "/a", onclick }).container.querySelector("a"))).toBe(false);
		expect(navigate).not.toHaveBeenCalled();
	});
});
