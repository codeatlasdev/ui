import { afterEach, expect, it, mock } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setRouter } from "../../utils/route-link.ts";
import RowLink from "./RowLink.test.svelte";

afterEach(() => setRouter(null));

// #2237: a list whose rows open a record had no piece for it, so each app put a Button in the first cell.
it("a row with href opens the record from any cell, through the one link in it", async () => {
	const navigate = mock();
	const onremove = mock();
	setRouter({ navigate });
	const screen = render(RowLink, { onremove });
	const link = screen.getByRole("link", { name: "Ana Souza" });
	expect(link.getAttribute("href")).toBe("#order-1042");
	expect(screen.container.querySelector("tbody tr")?.hasAttribute("tabindex")).toBe(false);

	await click(screen.container.querySelector('[data-testid="total"]') as HTMLElement);
	expect(navigate.mock.calls).toEqual([["#order-1042"]]);
	await click(link);
	expect(navigate).toHaveBeenCalledTimes(2);

	await click(screen.getByRole("button", { name: "Remove" }));
	expect(onremove).toHaveBeenCalledTimes(1);
	expect(navigate).toHaveBeenCalledTimes(2);
	expect(await checkA11y(screen.container)).toHaveNoViolations();
});
