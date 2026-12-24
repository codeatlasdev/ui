import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	byRole,
	byText,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import CompactActions from "./CompactActions.test.svelte";
import PageShell from "./PageShell.svelte";
import TitleMenu from "./TitleMenu.test.svelte";

stubPopoverApi();

const cleanups: (() => void)[] = [];
beforeAll(() => {
	for (const sheet of ["../../styles/tokens.css", "./page-shell.css"])
		cleanups.push(applySheet(new URL(sheet, import.meta.url)));
});
afterAll(() => {
	for (const c of cleanups) c();
});

const rows = createRawSnippet(() => ({ render: () => "<p>Rows</p>" }));

describe("PageShell subtitle (#1830)", () => {
	for (const density of ["compact", "comfortable"] as const)
		it(`${density}: a visible line under the title that ends in an ellipsis`, async () => {
			const { container } = render(PageShell, {
				title: "Deals",
				subtitle: "Q3 2026 · 128 open deals in 4 pipelines",
				density,
				children: rows,
			});
			const line = byText(container, "Q3 2026 · 128 open deals in 4 pipelines");
			expect(container.querySelector("h1")?.textContent).toBe("Deals");
			const style = getComputedStyle(line);
			expect(style.display).not.toBe("none");
			expect(style.whiteSpace).toBe("nowrap");
			expect(style.textOverflow).toBe("ellipsis");
			expect(await checkA11y(container)).toHaveNoViolations();
		});
});

const meta = (root: HTMLElement) => root.querySelector(".ca-page-shell__meta") as HTMLElement;
// happy-dom reports a zero length as "0".
const floor = (root: HTMLElement) => getComputedStyle(meta(root)).minWidth.replace(/^0px$/, "0");

// #1830: on a phone a compact header kept every action that fit and crushed the title to nothing. While the
// actions can fold into More (a primary one), the title keeps its floor, so they fold instead.
describe("PageShell compact actions (#1830)", () => {
	it("the title keeps its floor while the actions can fold into More", async () => {
		const { container } = render(CompactActions, { primary: true });
		await until(() => container.querySelector(".ca-page-shell__actions[data-collapse]"));
		expect(floor(container)).not.toBe("0");
	});

	it("without a primary action nothing folds, so the title gives way", () => {
		const { container } = render(CompactActions, { primary: false });
		expect(container.querySelector(".ca-page-shell__actions[data-collapse]")).toBeNull();
		expect(floor(container)).toBe("0");
	});
});

describe("PageShell folded actions (#2824)", () => {
	it("folds nothing by the number of actions unless maxActions asks: the 5.2 header", async () => {
		const { container } = render(CompactActions, { primary: false, menus: true });
		await Promise.resolve();
		expect(container.querySelector(".ca-page-shell__more")).toBeNull();
	});

	it("never folds a button that opens a popup: its menu would have nothing to anchor to", async () => {
		const { container } = render(CompactActions, { menus: true, maxActions: 2 });
		await until(() => container.querySelector(".ca-page-shell__actions [data-overflowed]"));
		const columns = container.querySelector('[aria-haspopup="menu"]')!;
		expect(columns.hasAttribute("data-overflowed")).toBe(false);
	});
});

describe("PageShell titleMenu (#1830)", () => {
	it("a chevron beside the title opens the app's menu and its choice applies", async () => {
		const { container } = render(TitleMenu);
		const chevron = byRole(container, "button", { name: "Sales options" });
		expect(chevron.getAttribute("aria-haspopup")).toBe("menu");
		expect(chevron.closest(".ca-page-shell__heading")).not.toBeNull();
		await click(chevron);
		await click(await until(() => byRole(document.body, "menuitem", { name: "Renewals" })));
		await until(() => container.querySelector("h1")?.textContent === "Renewals" || null);
		expect(byRole(container, "button", { name: "Renewals options" })).toBeTruthy();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
