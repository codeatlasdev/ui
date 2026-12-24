import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import RouteError from "./RouteError.svelte";

const error = { message: "An unexpected error occurred.", id: "9f1c-42" };

describe("the error id on the error page", () => {
	it("is shown for a server error, so it can be sent to support", async () => {
		const { container } = render(RouteError, { status: 500, error });
		expect(container.textContent).toContain("Error id");
		expect(container.querySelector("code")?.textContent).toBe("9f1c-42");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("is left out for a page that does not exist, which no log records", () => {
		const { container } = render(RouteError, { status: 404, error });
		expect(container.textContent).not.toContain("9f1c-42");
	});
});
