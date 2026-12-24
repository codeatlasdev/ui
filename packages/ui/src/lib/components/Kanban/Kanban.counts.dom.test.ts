import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import PageTitle from "../PageShell/PageTitle.svelte";
import Kanban from "./Kanban.svelte";

const card = createRawSnippet(() => ({ render: () => `<span>card</span>` }));
const board = (column: Record<string, unknown>) =>
	render(Kanban, {
		columns: [{ id: "a", label: "New", items: [{ id: "1" }], ...column }],
		getId: (c: unknown) => (c as { id: string }).id,
		card,
		compact: false,
		label: "Leads",
	}).container;
const title = (count: number | string) =>
	render(PageTitle, {
		id: "t",
		title: "Deals",
		count,
		display: false,
		compact: true,
	}).container;

describe("counts are written in the app's locale (#2617)", () => {
	it("a Kanban column writes its total, limit and names with separators", () => {
		const root = board({ total: 12873, limit: 20000, hasMore: true });
		const count = root.querySelector(".ca-kanban__count")?.textContent ?? "";
		expect(count).toContain("12,873/20,000");
		expect(count).toContain("12,873 of 20,000 cards");
		expect(root.querySelector("ul")?.getAttribute("aria-label")).toBe("New, 12,873 cards");
		expect(root.querySelector(".ca-kanban__more")?.textContent?.trim()).toBe("Load more (12,872)");
	});

	it("a numeric PageShell count is grouped, in text and name", () => {
		const root = title(12873);
		expect(root.querySelector("h1")?.getAttribute("aria-label")).toBe("Deals, 12,873");
		expect(root.querySelector(".ca-page-shell__count")?.textContent).toBe("12,873");
	});

	it("a string count passes through", () => {
		expect(title("12873").querySelector("h1")?.getAttribute("aria-label")).toBe("Deals, 12873");
	});
});
