import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import KpiCard from "../KpiCard/KpiCard.svelte";
import Stat from "./Stat.svelte";

const help = createRawSnippet(() => ({
	render: () => `<button type="button" aria-label="About revenue">?</button>`,
}));
const spoken = (dd: Element) => {
	const copy = dd.cloneNode(true) as Element;
	for (const hidden of copy.querySelectorAll("[aria-hidden]")) hidden.remove();
	return copy.textContent?.trim();
};

// #2382: help beside the label, and a short number for a narrow card that stays complete when spoken.
describe("Stat and KpiCard: labelEnd and compact", () => {
	it("labelEnd renders on the label line, not in a card header", async () => {
		for (const screen of [
			render(Stat, { label: "Revenue", value: 1, labelEnd: help }),
			render(KpiCard, { title: "Revenue", value: 1, hint: "", labelEnd: help }),
		]) {
			expect(screen.container.querySelector("dt button")).not.toBeNull();
			expect(screen.container.querySelector(".ca-card__header")).toBeNull();
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		}
	});

	it("compact adds a short form and keeps the full value spoken", () => {
		const { container } = render(KpiCard, {
			title: "Revenue",
			value: 1234567,
			format: "currency",
			compact: "auto",
			hint: "",
		});
		const dd = container.querySelector(".ca-stat__value")!;
		expect(dd.querySelector(".ca-x-stat-compact")?.textContent).toBe("R$1.2M");
		expect(dd.querySelector(".ca-x-stat-compact")?.closest('[aria-hidden="true"]')).not.toBeNull();
		expect(spoken(dd)).toBe("R$1,234,567.00");
	});

	it("a number that has no shorter form is written once", () => {
		const { container } = render(Stat, { label: "Leads", value: 128, compact: "auto" });
		expect(container.querySelector(".ca-stat__value")?.textContent?.trim()).toBe("128");
	});
});
