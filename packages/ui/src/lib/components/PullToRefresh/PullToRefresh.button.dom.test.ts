import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import PullToRefresh from "./PullToRefresh.svelte";

const children = createRawSnippet(() => ({ render: () => "<p>rows</p>" }));

describe('PullToRefresh button="focus" (#2453)', () => {
	it("keeps the button for keyboard only, on a fine pointer too", async () => {
		const { container, getByRole } = render(PullToRefresh, {
			onrefresh: () => {},
			button: "focus",
			children,
		});
		expect(
			getByRole("button", { name: "Refresh" }).closest(".ca-sr-only--focusable")
		).not.toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("shows it by default", () => {
		const { getByRole } = render(PullToRefresh, { onrefresh: () => {}, children });
		expect(getByRole("button", { name: "Refresh" }).closest(".ca-sr-only")).toBeNull();
	});
});
