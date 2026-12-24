import { describe, expect, it } from "bun:test";
import { Inbox } from "@lucide/svelte";
import { createRawSnippet } from "svelte";
import { q } from "../../../../tests/_helpers/dom";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import EmptyState from "./EmptyState.svelte";
import InShell from "./EmptyStateInShell.test.svelte";

// DOM layer (#1354; the browser half went with Playwright, #1769): roles, names, structure, heading levels, the guide
// link. Row and hero geometry, the title's computed look and the guide's position below the actions (layout) are checked by hand in a browser.
const snip = (html: string) => createRawSnippet(() => ({ render: () => html }));

describe("EmptyState", () => {
	it("is a status named by its title, with a heading", async () => {
		const screen = render(EmptyState, { title: "No results" });
		expect(screen.getByRole("status", { name: "No results" })).toBeTruthy();
		expect(screen.getByRole("heading", { name: "No results" })).toBeTruthy();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("renders description text", () => {
		const screen = render(EmptyState, { title: "Empty", description: "Try another filter" });
		expect(screen.getByText("Try another filter")).toBeTruthy();
	});

	it("description prop wins over children", () => {
		const screen = render(EmptyState, {
			title: "Empty",
			description: "From prop",
			children: snip("<span>From child</span>"),
		});
		expect(screen.getByText("From prop")).toBeTruthy();
		expect(() => screen.getByText("From child")).toThrow();
	});

	it("children render as the description when no description prop", () => {
		const screen = render(EmptyState, {
			title: "Empty",
			children: snip("<span>From child</span>"),
		});
		expect(screen.getByText("From child")).toBeTruthy();
	});

	it("renders no description/actions containers when absent", () => {
		const screen = render(EmptyState, { title: "Empty" });
		expect(screen.container.querySelector(".ca-empty__description")).toBeNull();
		expect(screen.container.querySelector(".ca-empty__actions")).toBeNull();
		expect(screen.container.querySelector(".ca-empty__icon")).toBeNull();
	});

	it("renders the actions snippet with interactive content", async () => {
		const screen = render(EmptyState, {
			title: "Empty",
			description: "Nothing here",
			actions: snip(`<button type="button">Create item</button>`),
		});
		expect(screen.getByRole("button", { name: "Create item" })).toBeTruthy();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("icon is decorative (aria-hidden) and rendered as svg", async () => {
		const screen = render(EmptyState, { title: "Empty", icon: Inbox });
		const tile = q(screen.container, ".ca-empty__icon");
		expect(tile.getAttribute("aria-hidden")).toBe("true");
		expect(tile.querySelector("svg")).not.toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("hero variant uses the larger icon and passes axe with all parts", async () => {
		const screen = render(EmptyState, {
			title: "Welcome",
			variant: "hero",
			icon: Inbox,
			description: "Start by creating something",
			actions: snip(`<button type="button">Get started</button>`),
		});
		expect(screen.getByRole("status").classList.contains("ca-empty--hero")).toBe(true);
		expect(q(screen.container, ".ca-empty__icon svg").getAttribute("width")).toBe("32");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("default variant uses a 24px icon", () => {
		const screen = render(EmptyState, { title: "x", icon: Inbox });
		expect(q(screen.container, ".ca-empty__icon svg").getAttribute("width")).toBe("24");
	});

	describe("heading level", () => {
		const level = (c: HTMLElement) => q(c, ".ca-empty__title").tagName;

		it("stays h5 outside a PageShell", () => {
			expect(level(render(EmptyState, { title: "Empty" }).container)).toBe("H5");
		});

		it.each([2, 3, 4, 5, 6] as const)("headingLevel %i renders that heading", (headingLevel) => {
			const screen = render(EmptyState, { title: "Empty", headingLevel });
			expect(level(screen.container)).toBe(`H${headingLevel}`);
			expect(screen.getByRole("heading", { name: "Empty" }).tagName).toBe(`H${headingLevel}`);
		});

		it("defaults to h2 inside a PageShell, with no heading-order violation", async () => {
			const screen = render(InShell, {});
			expect(level(screen.container)).toBe("H2");
			expect(
				await checkA11y(screen.container, { runOnly: ["heading-order"] })
			).toHaveNoViolations();
		});

		it("an explicit headingLevel wins over the PageShell default", () => {
			expect(level(render(InShell, { headingLevel: 3 }).container)).toBe("H3");
		});
	});
});

describe('EmptyState size="row" (#992)', () => {
	const row = {
		size: "row" as const,
		icon: Inbox,
		title: "No one in this queue",
		description: "New tickets land here.",
		actions: snip(`<button type="button">Add ticket</button>`),
	};

	it("keeps its name, text and action; no heading", async () => {
		const screen = render(EmptyState, row);
		expect(screen.getByRole("status", { name: row.title })).toBeTruthy();
		expect(screen.getByText(row.title)).toBeTruthy();
		expect(screen.getByText(row.description)).toBeTruthy();
		expect(screen.getByRole("button", { name: "Add ticket" })).toBeTruthy();
		// Five empty rows must not add five headings to the page outline.
		expect(screen.container.querySelector("h1, h2, h3, h4, h5, h6")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("uses a 16px icon and leaves the default size without the row class", () => {
		const screen = render(EmptyState, row);
		expect(q(screen.container, ".ca-empty").classList.contains("ca-empty--row")).toBe(true);
		expect(q(screen.container, ".ca-empty__icon svg").getAttribute("width")).toBe("16");
		const stacked = render(EmptyState, { ...row, size: undefined });
		expect(q(stacked.container, ".ca-empty").classList.contains("ca-empty--row")).toBe(false);
		expect(stacked.container.querySelector("h5")).not.toBeNull();
	});
});

// #1330: an unconfigured feature explains itself, offers the action and points to the guide.
describe("EmptyState guide (#1330)", () => {
	const props = {
		icon: Inbox,
		title: "No crew server paired",
		description: "A crew server runs your agents while you are away.",
		actions: snip(`<button type="button">Pair a crew server</button>`),
		guide: { label: "How to install a crew server", href: "https://example.com/guide" },
	};

	it("renders the guide as an external link after the action, naming the new tab", async () => {
		const screen = render(EmptyState, props);
		const link = screen.getByRole("link", { name: /How to install a crew server/ });
		expect(link.getAttribute("href")).toBe("https://example.com/guide");
		expect(link.getAttribute("target")).toBe("_blank");
		expect(link.getAttribute("rel")).toBe("noopener noreferrer");
		expect(link.textContent).toContain("(opens in a new tab)");
		const root = q(screen.container, ".ca-empty");
		const action = q(root, ".ca-empty__actions");
		const guide = q(root, ".ca-empty__guide");
		expect(action.compareDocumentPosition(guide) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(guide.contains(link)).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("renders nothing without a guide, and works without actions", async () => {
		const none = render(EmptyState, { title: "Empty" });
		expect(none.container.querySelector(".ca-empty__guide")).toBeNull();
		none.unmount();
		const only = render(EmptyState, { title: "Empty", guide: props.guide });
		expect(only.getByRole("link", { name: /How to install/ })).toBeTruthy();
		expect(await checkA11y(only.container)).toHaveNoViolations();
	});

	it("works in the hero variant and the row size", async () => {
		const hero = render(EmptyState, { ...props, variant: "hero" });
		expect(hero.getByRole("link", { name: /How to install/ })).toBeTruthy();
		hero.unmount();
		const row = render(EmptyState, { ...props, size: "row" });
		expect(row.getByRole("link", { name: /How to install/ })).toBeTruthy();
		expect(await checkA11y(row.container)).toHaveNoViolations();
	});
});
