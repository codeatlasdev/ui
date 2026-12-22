import { expect, it, mock } from "bun:test";
import { createRawSnippet } from "svelte";
import { click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import IconButton from "./IconButton.svelte";

it("a loading IconButton keeps the focus and refuses the click (#2237)", async () => {
	const onclick = mock();
	const children = createRawSnippet(() => ({ render: () => "<svg></svg>" }));
	const screen = render(IconButton, { "aria-label": "Refresh", children, onclick });
	const button = screen.getByRole("button", { name: "Refresh" }) as HTMLButtonElement;
	button.focus();
	await screen.rerender({ loading: true });
	expect(button.disabled).toBe(false);
	expect(document.activeElement).toBe(button);
	expect(button.getAttribute("aria-disabled")).toBe("true");
	await click(button);
	expect(onclick).not.toHaveBeenCalled();
});
