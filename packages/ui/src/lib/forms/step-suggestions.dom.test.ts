import { describe, expect, it } from "bun:test";
import {
	checkA11y,
	click,
	fill,
	press,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import StepSearch from "./StepSearch.svelte";
import type { StepForm } from "./step-form.svelte.js";
import Harness from "./step-wizard.test.svelte";

const usual = [
	{ value: "o", label: "Office" },
	{ value: "c", label: "Client" },
];

describe("StepSearch suggestions before typing (#2536)", () => {
	it("shows them, preselects none, and typing replaces them", async () => {
		const chosen: unknown[] = [];
		const screen = render(StepSearch, {
			search: async () => [{ value: "p", label: "Port" }],
			suggestions: usual,
			onselect: (e: unknown) => void chosen.push(e),
			label: "Where to?",
			debounce: 0,
		});
		const input = screen.container.querySelector("input")!;
		expect(screen.getAllByRole("option").map((o) => o.textContent?.trim())).toEqual([
			"Office",
			"Client",
		]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await press(input, "Enter");
		expect(chosen).toEqual([]);
		await press(input, "ArrowDown");
		await press(input, "Enter");
		expect(chosen).toEqual([{ value: "o", label: "Office" }]);
		await fill(input, "po");
		await until(() => screen.queryByRole("option", { name: "Port" }));
		expect(screen.queryByRole("option", { name: "Office" })).toBeNull();
	});

	it("onpick sets another answer and the wizard moves on once", async () => {
		const options = {
			steps: [
				{
					id: "place",
					label: "Where to?",
					kind: "search",
					search: async () => [],
					suggestions: usual,
					onpick: (s: { label: string }, { set }: { set: (id: string, v: unknown) => void }) =>
						set("purpose", `visit ${s.label}`),
				},
				{ id: "purpose", label: "Why?", kind: "text" },
				{ id: "notes", label: "Notes", kind: "text", optional: true },
			],
		};
		const screen = render(Harness, { options } as never);
		const form = screen.exports.form as StepForm;
		await click(screen.getByRole("option", { name: "Client" }));
		expect(form.values.purpose).toBe("visit Client");
		expect(form.index).toBe(1);
	});
});
