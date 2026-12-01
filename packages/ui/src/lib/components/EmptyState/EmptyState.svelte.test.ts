import { Inbox } from "@lucide/svelte";
import { createRawSnippet } from "svelte";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import EmptyState from "./EmptyState.svelte";
import InShell from "./EmptyStateInShell.test.svelte";

const snip = (html: string) => createRawSnippet(() => ({ render: () => html }));

describe("EmptyState", () => {
	describe("heading level", () => {
		it("looks the same at every level", async () => {
			const sizes = new Set<string>();
			for (const headingLevel of [2, 5] as const) {
				const screen = await render(EmptyState, { title: "Empty", headingLevel });
				const cs = getComputedStyle(q(screen.container, ".ca-empty__title") as HTMLElement);
				sizes.add(`${cs.fontSize}|${cs.fontWeight}|${cs.marginTop}|${cs.marginBottom}`);
				screen.unmount();
			}
			expect(sizes.size).toBe(1);
		});
	});
});

describe("EmptyState tokens (#707)", () => {
	it("the tokens restyle the tile, title gap, description and actions; unset they change nothing", async () => {
		const actions = createRawSnippet(() => ({ render: () => "<a href='/'>Go</a>" }));
		const props = {
			icon: Inbox,
			title: "Invitation unavailable",
			description: "Ask for a new link.",
			actions,
		};
		const plain = await render(EmptyState, props);
		const p = plain.container.querySelector(".ca-empty") as HTMLElement;
		const gap = (root: HTMLElement) =>
			(root.querySelector(".ca-empty__description") as HTMLElement).getBoundingClientRect().top -
			(root.querySelector(".ca-empty__title") as HTMLElement).getBoundingClientRect().bottom;
		expect(Math.round(gap(p))).toBe(12);

		const screen = await render(EmptyState, props);
		const root = screen.container.querySelectorAll(".ca-empty")[0] as HTMLElement;
		for (const [k, v] of Object.entries({
			"--ca-empty-icon-bg": "rgb(1, 2, 3)",
			"--ca-empty-icon-border": "1px solid rgb(4, 5, 6)",
			"--ca-empty-icon-radius": "12px",
			"--ca-empty-title-gap": "4px",
			"--ca-empty-description-size": "14px",
			"--ca-empty-description-max-width": "none",
			"--ca-empty-actions-margin": "0px",
		}))
			root.style.setProperty(k, v);
		const icon = root.querySelector(".ca-empty__icon") as HTMLElement;
		expect(getComputedStyle(icon).backgroundColor).toBe("rgb(1, 2, 3)");
		expect(getComputedStyle(icon).borderTopColor).toBe("rgb(4, 5, 6)");
		expect(getComputedStyle(icon).borderTopLeftRadius).toBe("12px");
		expect(Math.round(gap(root))).toBe(4);
		const desc = root.querySelector(".ca-empty__description") as HTMLElement;
		expect(getComputedStyle(desc).fontSize).toBe("14px");
		expect(getComputedStyle(desc).maxWidth).toBe("none");
		expect(
			getComputedStyle(root.querySelector(".ca-empty__actions") as HTMLElement).marginTop
		).toBe("0px");
	});
});

// #992: an empty slot inside a list or a grid of sibling cards is one line, not a whole card.
describe('EmptyState size="row" (#992)', () => {
	const row = {
		size: "row" as const,
		icon: Inbox,
		title: "No one in this queue",
		description: "New tickets land here.",
		// A control-height action, like a Button in the slot.
		actions: snip(
			`<button type="button" style="height: var(--ca-control-height)">Add ticket</button>`
		),
	};
	const box = (el: Element) => el.getBoundingClientRect();
	const mid = (el: Element) => box(el).top + box(el).height / 2;

	it("lays icon, text and action on one line", async () => {
		const screen = await render(EmptyState, row);
		const root = q(screen.container, ".ca-empty");
		const [icon, title, desc, actions] = [
			".ca-empty__icon",
			".ca-empty__title",
			".ca-empty__description",
			".ca-empty__actions",
		].map((s) => q(root, s));
		// One control height plus a small inset, never the stacked block (~200px).
		expect(box(root).height).toBeLessThanOrEqual(56);
		for (const el of [title, desc, actions]) expect(Math.abs(mid(el) - mid(icon))).toBeLessThan(4);
		expect(box(title).left).toBeGreaterThan(box(icon).right);
		expect(box(actions).left).toBeGreaterThan(box(desc).right);
		expect(q(icon, "svg").getAttribute("width")).toBe("16");
	});

	it("wraps in a narrow slot instead of overflowing", async () => {
		// A title wider than the slot on one line: it must wrap, not push the row sideways.
		const title = "No one is waiting in the priority support queue right now";
		const screen = await render(EmptyState, { ...row, title });
		const root = q(screen.container, ".ca-empty");
		(root.parentElement as HTMLElement).style.width = "240px";
		expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
		expect(box(q(root, ".ca-empty__actions")).right).toBeLessThanOrEqual(box(root).right);
	});

	it("leaves the default size stacked", async () => {
		const screen = await render(EmptyState, { ...row, size: undefined });
		const root = q(screen.container, ".ca-empty");
		expect(root.classList.contains("ca-empty--row")).toBe(false);
		expect(box(q(root, ".ca-empty__icon")).bottom).toBeLessThanOrEqual(
			box(q(root, ".ca-empty__title")).top
		);
		expect(screen.container.querySelector("h5")).not.toBeNull();
	});
});

describe("EmptyState title leading (#1005)", () => {
	it("keeps its heading's line-height until --ca-empty-title-leading is set", async () => {
		const screen = await render(EmptyState, { title: "No data", headingLevel: 5 });
		const title = q(screen.container, ".ca-empty__title");
		// The h5 rule in base.css: an `inherit` fallback took the body leading and grew every state by 10px.
		expect(Number.parseFloat(getComputedStyle(title).lineHeight)).toBeCloseTo(
			Number.parseFloat(getComputedStyle(title).fontSize) * 1.3
		);
		title.closest<HTMLElement>(".ca-empty")?.style.setProperty("--ca-empty-title-leading", "2");
		expect(Number.parseFloat(getComputedStyle(title).lineHeight)).toBeCloseTo(
			Number.parseFloat(getComputedStyle(title).fontSize) * 2
		);
	});
});

describe("EmptyState hero actions (#1338)", () => {
	const hero = async (column: number) => {
		const screen = await render(EmptyState, {
			title: "Voice is off",
			variant: "hero",
			icon: Inbox,
			description: "Turn voice on in the session settings.",
			actions: snip(`<button type="button" class="ca-btn">Go to sessions</button>`),
		});
		const root = screen.container.querySelector(".ca-empty") as HTMLElement;
		(root.parentElement as HTMLElement).style.width = `${column}px`;
		const w = (sel: string) =>
			(root.querySelector(sel) as HTMLElement).getBoundingClientRect().width;
		return {
			button: w(".ca-empty__actions > button"),
			text: Math.max(w(".ca-empty__title"), w(".ca-empty__description")),
		};
	};

	it("sizes the action to its label in a page or card column", async () => {
		for (const column of [480, 720, 1280]) {
			const { button } = await hero(column);
			// A one-line label, not a bar as wide as the text block.
			expect(button, `${column}px`).toBeLessThan(200);
		}
	});

	it("stacks it full width in a phone-wide slot", async () => {
		const { button } = await hero(360);
		expect(button).toBeGreaterThan(280);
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

	it("sits under the actions in the hero variant and stays on the row's line", async () => {
		const hero = await render(EmptyState, { ...props, variant: "hero" });
		const g = q(hero.container, ".ca-empty__guide").getBoundingClientRect();
		const a = q(hero.container, ".ca-empty__actions").getBoundingClientRect();
		expect(g.top).toBeGreaterThanOrEqual(a.bottom - 1);
		hero.unmount();
		const row = await render(EmptyState, { ...props, size: "row" });
		await expect.element(row.getByRole("link", { name: /How to install/ })).toBeVisible();
		expect(await checkA11y(row.container)).toHaveNoViolations();
	});
});

// Contrast of the default, hero, row and guide layouts (the DOM layer checks roles, names and structure without it).
describe("EmptyState contrast", () => {
	it("default, hero and row layouts and the guide pass axe with contrast", async () => {
		const base = {
			icon: Inbox,
			title: "No results",
			description: "Try another filter",
			actions: snip(`<button type="button">Create item</button>`),
		};
		const states = [
			base,
			{ ...base, variant: "hero" as const },
			{ ...base, size: "row" as const },
			{ ...base, guide: { label: "How it works", href: "https://example.com/guide" } },
		];
		for (const props of states) {
			const screen = await render(EmptyState, props);
			await expect.element(screen.getByRole("status")).toBeVisible();
			expect(
				await checkA11y(screen.container),
				JSON.stringify(Object.keys(props))
			).toHaveNoViolations();
			screen.unmount();
		}
		const shell = await render(InShell, {});
		expect(await checkA11y(shell.container, { runOnly: ["heading-order"] })).toHaveNoViolations();
	});
});
