import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import QueryError from "./QueryError.svelte";
import { describeError } from "./describe-error.js";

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

describe("describeError statuses (#2634)", () => {
	it.each([408, 429])("offers a retry for %i", (status) => {
		expect(describeError({ status })).toMatchObject({ kind: "unknown", retryable: true });
	});

	it("reads status 0 as no answer, not as a rejection", () => {
		expect(describeError({ status: 0 })).toMatchObject({ kind: "network", retryable: true });
	});
});
