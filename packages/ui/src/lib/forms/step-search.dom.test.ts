import { describe, expect, it } from "bun:test";
import {
	checkA11y,
	click,
	fill,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import StepSearch from "./StepSearch.svelte";

describe("StepSearch sublabel (#2366)", () => {
	const people = [
		{ value: "1", label: "Alex Lee", sublabel: "North branch" },
		{ value: "2", label: "Alex Lee", sublabel: "South branch" },
	];

	it("shows it in the option's name and stores only the label", async () => {
		const chosen: unknown[] = [];
		const screen = render(StepSearch, {
			search: async () => people,
			onselect: (e: unknown) => void chosen.push(e),
			label: "Person",
			debounce: 0,
		});
		await fill(screen.container.querySelector("input")!, "alex lee");
		const south = await until(() =>
			screen.queryByRole("option", { name: /Alex Lee\s+South branch/ })
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await click(south);
		expect(chosen).toEqual([{ value: "2", label: "Alex Lee" }]);
	});
});
