import { describe, expect, it, mock } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setRouter } from "../../utils/route-link.js";
import SummaryLine from "./SummaryLine.svelte";

const parts = [
	{ text: "12 overdue", tone: "error" as const, href: "?status=overdue" },
	{ text: "8 from one customer", tone: "warning" as const },
];
const sentence = (c: Element) => c.textContent?.replace(/\s+/g, " ").trim();

describe("SummaryLine (#2521)", () => {
	it("reads as one sentence with its links and buttons", async () => {
		const open = mock(() => {});
		const view = render(SummaryLine, {
			lead: "Today",
			parts: [...parts, { text: "3 late", onclick: open }],
		});
		expect(sentence(view.container)).toBe("Today: 12 overdue, 8 from one customer, 3 late");
		expect(view.getByRole("link", { name: "12 overdue" }).getAttribute("href")).toBe(
			"?status=overdue"
		);
		await click(view.getByRole("button", { name: "3 late" }));
		expect(open).toHaveBeenCalled();
		expect(await checkA11y(view.container)).toHaveNoViolations();
	});

	it("keeps a line while loading, says `empty`, and else renders nothing", async () => {
		const view = render(SummaryLine, { parts: [], loading: true });
		expect(view.container.querySelector("[aria-busy='true']")).not.toBeNull();
		await view.rerender({ loading: false, empty: "Nothing needs attention" });
		expect(sentence(view.container)).toBe("Nothing needs attention");
		await view.rerender({ empty: undefined });
		expect(view.container.querySelector(".ca-summary-line")).toBeNull();
	});
});

describe("SummaryLine router (#2628)", () => {
	it("sends a plain click on a linked part to the app's router", async () => {
		const navigate = mock();
		setRouter({ navigate });
		try {
			const view = render(SummaryLine, { parts: [{ text: "12 overdue", href: "/invoices" }] });
			await click(view.getByRole("link", { name: "12 overdue" }));
			expect(navigate).toHaveBeenCalledWith("/invoices");
		} finally {
			setRouter(null);
		}
	});
});
