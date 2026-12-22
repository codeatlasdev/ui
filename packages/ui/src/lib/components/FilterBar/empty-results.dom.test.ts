import { expect, it, mock } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import EmptyResults from "./EmptyResults.svelte";

it("clears a search or a filter without a list of the filters in force (#2237)", async () => {
	const onclear = mock();
	const screen = render(EmptyResults, { title: "Nobody here", onclear });
	await click(screen.getByRole("button", { name: "Clear filters" }));
	expect(onclear).toHaveBeenCalledTimes(1);
	expect(await checkA11y(screen.container)).toHaveNoViolations();
	const none = render(EmptyResults, { filters: [], onclear });
	expect(none.container.querySelector("button")).toBeNull();
});
