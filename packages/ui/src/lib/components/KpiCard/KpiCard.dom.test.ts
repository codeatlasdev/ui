import { describe, expect, it, mock } from "bun:test";
import { Send } from "@lucide/svelte";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import KpiCard from "./KpiCard.svelte";
import FooterStat from "./KpiFooterStat.test.svelte";
import IconSnippet from "./KpiIconSnippet.test.svelte";

// #1807: `icon` takes the icon component or a snippet. A snippet used to be rendered as a component, and
// Svelte threw invalid_snippet_arguments, taking the whole route down.
describe("icon prop: component or snippet", () => {
	it("an inline {#snippet icon()} renders in KpiCard and EmptyState", () => {
		const screen = render(IconSnippet, {});
		expect(screen.container.querySelector("[data-testid=kpi-icon]")).not.toBeNull();
		expect(screen.container.querySelector("[data-testid=empty-icon]")).not.toBeNull();
	});

	it("the icon component still gets its size", () => {
		const screen = render(KpiCard, { title: "Sent", value: 12, icon: Send });
		expect(screen.container.querySelector("svg.lucide-send")?.getAttribute("width")).toBe("16");
	});

	it("a raw snippet (createRawSnippet) renders too", () => {
		const icon = createRawSnippet(() => ({ render: () => `<svg data-testid="raw"></svg>` }));
		const screen = render(KpiCard, { title: "Sent", value: 12, icon });
		expect(screen.container.querySelector("[data-testid=raw]")).not.toBeNull();
	});
});

// #2492: the number opens the list behind it, and a failed query does not read as "no data".
describe("KpiCard link, action and error", () => {
	const base = { title: "Open invoices", value: 12, hint: "Now" };

	it("`href` makes the title the one link, described by the value", async () => {
		const screen = render(KpiCard, { ...base, href: "/invoices" });
		const link = screen.getByRole("link", { name: "Open invoices" });
		expect(link.getAttribute("href")).toBe("/invoices");
		const value = screen.container.querySelector(".ca-stat__value");
		expect(link.getAttribute("aria-describedby")).toBe(value?.id ?? "");
		expect(screen.container.querySelectorAll("a, button")).toHaveLength(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("`onclick` makes it a button named by `linkLabel`", () => {
		const onclick = mock();
		const screen = render(KpiCard, { ...base, onclick, linkLabel: "Open invoices list" });
		screen.getByRole("button", { name: "Open invoices list" }).click();
		expect(onclick).toHaveBeenCalledTimes(1);
	});

	it("`error` replaces the number, and `onretry` offers a retry", async () => {
		const onretry = mock();
		const screen = render(KpiCard, { ...base, value: null, trend: 3, error: true, onretry });
		const value = screen.container.querySelector(".ca-stat__value");
		expect(value?.textContent).toContain("Could not load");
		expect(value?.textContent).not.toContain("No data");
		expect(screen.container.querySelector(".ca-stat__trend")).toBeNull();
		screen.getByRole("button", { name: "Try again" }).click();
		expect(onretry).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("`error` takes the message", () => {
		const screen = render(KpiCard, { ...base, error: "Ledger offline" });
		expect(screen.container.querySelector(".ca-stat__value")?.textContent).toContain(
			"Ledger offline"
		);
	});
});

describe("KpiCard link target and nested stats (#2629)", () => {
	it("keeps `target`, with the `rel` of a `Card`, on the card's link", () => {
		const screen = render(KpiCard, {
			title: "Sent",
			value: 12,
			hint: "",
			href: "/sent",
			target: "_blank",
		});
		const link = screen.getByRole("link", { name: "Sent" });
		expect(link.getAttribute("target")).toBe("_blank");
		expect(link.getAttribute("rel")).toBe("noopener noreferrer");
	});

	it("leaves a Stat in `footer` without the card's link and error", () => {
		const { container } = render(FooterStat, {});
		const stat = container.querySelector(".ca-kpi__footer .ca-stat")!;
		expect(stat.querySelector("a")).toBeNull();
		expect(stat.textContent).toContain("20");
		expect(container.querySelectorAll("a")).toHaveLength(1);
	});
});
