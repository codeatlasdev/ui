import { createRawSnippet } from "svelte";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import Badge from "../components/Badge/Badge.svelte";
import Chip from "../components/Chip/Chip.svelte";
import StatusChip from "../components/StatusChip/StatusChip.svelte";

// #1068: a status row that appears piece by piece pushes the next line down. Badge, StatusChip and
// Chip take `skeleton` like Stat/Card/Table: same box as loaded, busy, content not readable.
const cases = [
	[
		"Badge",
		Badge,
		{ tone: "success", children: createRawSnippet(() => ({ render: () => "Paid on time" })) },
		".ca-badge",
	],
	["StatusChip", StatusChip, { status: "success", label: "Synced" }, ".ca-status-chip"],
	["Chip", Chip, { label: "Overdue invoices", onclick: () => {} }, ".ca-chip"],
] as const;

describe("status skeletons (#1068)", () => {
	for (const [name, Component, props, sel] of cases) {
		it(`${name}: skeleton keeps the loaded box, is busy and hides the content`, async () => {
			const loaded = await render(Component as never, props as never);
			const box = (loaded.container.querySelector(sel) as HTMLElement).getBoundingClientRect();
			const loading = await render(Component as never, { ...props, skeleton: true } as never);
			const host = loading.container.querySelector(sel) as HTMLElement;
			const r = host.getBoundingClientRect();
			expect([Math.round(r.width), Math.round(r.height)]).toEqual([
				Math.round(box.width),
				Math.round(box.height),
			]);
			expect(host.hasAttribute("data-skeleton")).toBe(true);
			expect(host.getAttribute("aria-busy")).toBe("true");
			// No readable text while loading: hidden children, or transparent text for bare text.
			const visibleText = [...host.querySelectorAll("*"), host].some((el) => {
				const cs = getComputedStyle(el);
				const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
				return own && cs.visibility !== "hidden" && cs.color !== "rgba(0, 0, 0, 0)";
			});
			expect(visibleText).toBe(false);
			expect(await checkA11y(loading.container)).toHaveNoViolations();
		});
	}
});
