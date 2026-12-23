import { describe, expect, it, mock } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setRouter } from "../../utils/route-link.js";
import Row from "./ListItem.svelte";
import ListItem from "./ListItem.test.svelte";

describe("ListItem (#2485)", () => {
	it("makes the row a link with its actions as separate controls", async () => {
		const open = mock(() => {});
		const download = mock(() => {});
		const view = render(ListItem, { onopen: open, ondownload: download });
		const link = view.getByRole("link", { name: "Invoice 12" });
		expect(link.getAttribute("aria-current")).toBe("true");
		expect(link.querySelector("button, a")).toBeNull();
		await click(view.getByRole("button", { name: "Download" }));
		await click(view.getByRole("button", { name: "Invoice 13" }));
		expect([download.mock.calls.length, open.mock.calls.length]).toEqual([1, 1]);
		const list = view.container.querySelector("ul")!;
		expect(document.getElementById(list.getAttribute("aria-labelledby")!)?.textContent).toBe(
			"Invoices"
		);
		expect(
			[...list.querySelectorAll(".ca-list-item__meta > span")].map((e) => e.textContent)
		).toEqual(["Card", "May 2"]);
		expect(await checkA11y(view.container)).toHaveNoViolations();
	});

	it("is not a list item outside a ListGroup (a sortable row has its own)", () => {
		const { container } = render(ListItem, { loose: true });
		expect(container.querySelector("li")).toBeNull();
		expect(container.querySelector(".ca-list-item")?.textContent).toContain("Alone");
	});

	it("sends a plain click on its link to the app's router", async () => {
		const navigate = mock();
		setRouter({ navigate });
		try {
			const view = render(Row, { title: "Invoice", href: "/x" });
			await click(view.getByRole("link", { name: "Invoice" }));
			expect(navigate).toHaveBeenCalledWith("/x");
		} finally {
			setRouter(null);
		}
	});
});
