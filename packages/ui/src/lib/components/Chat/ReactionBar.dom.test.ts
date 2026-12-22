import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ReactionBar from "./ReactionBar.svelte";

const icon = createRawSnippet(() => ({ render: () => `<svg data-thumb></svg>` }));
const reactions = [{ emoji: "agree", label: "Agree", icon, count: 3, mine: true }];

// #2395: a fixed reaction set draws icons and names them.
describe("ReactionBar icon reactions (#2395)", () => {
	it("draws the icon, names it with label and toggles with the emoji key", async () => {
		const toggled: unknown[] = [];
		const { container } = render(ReactionBar, {
			reactions,
			ontoggle: (...args: unknown[]) => toggled.push(args),
		} as never);
		const chip = byRole(container, "button", { name: "Agree, 3, you reacted", exact: true });
		expect(chip.querySelector("[data-thumb]")).not.toBeNull();
		expect(chip.textContent).not.toContain("agree");
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(chip);
		expect(toggled).toEqual([["agree", true]]);
	});

	it("does the same on a read-only chip", async () => {
		const { container } = render(ReactionBar, { reactions } as never);
		const chip = byRole(container, "img", { name: "Agree, 3, you reacted", exact: true });
		expect(chip.querySelector("[data-thumb]")).not.toBeNull();
		expect(chip.textContent).not.toContain("agree");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
