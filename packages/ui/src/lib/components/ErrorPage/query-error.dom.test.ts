import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import QueryError from "./QueryError.svelte";

const actions = createRawSnippet(() => ({ render: () => "<button>Report problem</button>" }));

describe("QueryError actions (#2349)", () => {
	it("renders them in the row of the retry button, and without onretry", async () => {
		const { container, getByRole, unmount } = render(QueryError, { onretry: () => {}, actions });
		const report = getByRole("button", { name: "Report problem" });
		expect(report.parentElement).toBe(getByRole("button", { name: "Try again" }).parentElement);
		expect(await checkA11y(container)).toHaveNoViolations();
		unmount();
		const alone = render(QueryError, { actions });
		expect(alone.getByRole("button").textContent).toBe("Report problem");
	});
});
