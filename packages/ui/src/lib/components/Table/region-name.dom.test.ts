import { expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Table from "./Table.svelte";

const children = createRawSnippet(() => ({
	render: () => "<tbody><tr><td>One</td></tr></tbody>",
}));

// Two scroll regions of a page with one name are one landmark to a screen reader (axe landmark-unique).
it("names its scroll region, the catalog's words by default", async () => {
	const named = render(Table, { children, "aria-label": "Changes in 5.3" });
	expect(named.getByRole("region").getAttribute("aria-label")).toBe("Changes in 5.3");
	const plain = render(Table, { children });
	expect(plain.container.querySelector("[role=region]")?.getAttribute("aria-label")).toBe(
		"Scrollable table"
	);
	expect(await checkA11y(named.container)).toHaveNoViolations();
});
