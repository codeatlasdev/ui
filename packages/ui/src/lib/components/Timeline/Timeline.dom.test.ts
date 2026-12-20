import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Timeline from "./Timeline.svelte";

// #1823: a run log built from data gives every step its detail from one snippet, with the step's own fields.
type Step = { label: string; output: string; variant?: "success" | "error" };
const steps: Step[] = [
	{ label: "Fetch lead", output: "200 OK", variant: "success" },
	{ label: "Send email", output: "SMTP 550", variant: "error" },
];
const detail = createRawSnippet((s: () => unknown, i: () => unknown) => ({
	render: () => `<pre>${i()}: ${(s() as Step).output}</pre>`,
}));

describe("Timeline detail snippet (#1823)", () => {
	it("renders each item's detail from one snippet, behind its own disclosure", async () => {
		const { container } = render(Timeline, { items: steps, detail });
		const toggles = steps.map((s) => byRole(container, "button", { name: s.label }));
		const panels = toggles.map((t) =>
			document.getElementById(t.getAttribute("aria-controls") ?? "")
		);
		expect(panels.map((p) => p?.textContent)).toEqual(["0: 200 OK", "1: SMTP 550"]);
		expect(panels.map((p) => p?.hidden)).toEqual([true, true]);
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(toggles[1]);
		expect(toggles[1].getAttribute("aria-expanded")).toBe("true");
		expect(panels.map((p) => p?.hidden)).toEqual([true, false]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("an item's own children win over the shared detail", () => {
		const own = createRawSnippet(() => ({ render: () => `<p>own</p>` }));
		const { container } = render(Timeline, {
			items: [{ ...steps[0], children: own }, steps[1]],
			detail,
		});
		const details = [...container.querySelectorAll(".ca-timeline__detail")];
		expect(details.map((d) => d.textContent)).toEqual(["own", "1: SMTP 550"]);
	});
});
