import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import QueryError from "../ErrorPage/QueryError.svelte";
import Boundary from "./Boundary.svelte";

const children = createRawSnippet<[string[]]>((rows) => ({
	render: () => `<p>${rows().join(",")}</p>`,
}));
const empty = createRawSnippet(() => ({ render: () => "<p>Nothing here</p>" }));
const retry = { name: "Try again" };

const query = (over: Record<string, unknown> = {}) => ({
	data: undefined as string[] | undefined,
	error: null as unknown,
	isPending: false,
	refetch: () => {},
	...over,
});

describe("Boundary with a query (#2489)", () => {
	it("draws loading, ready and empty from data, error and isPending", () => {
		const loading = render(Boundary, { query: query({ isPending: true }), children, empty });
		expect(loading.container.querySelector("[aria-busy=true]")).not.toBeNull();
		loading.unmount();
		const ready = render(Boundary, { query: query({ data: ["a", "b"] }), children, empty });
		expect(ready.container.textContent).toContain("a,b");
		ready.unmount();
		const none = render(Boundary, { query: query({ data: [] }), children, empty });
		expect(none.container.textContent).toContain("Nothing here");
	});

	it("keeps the data on screen when a refetch fails", () => {
		const { container, queryByRole } = render(Boundary, {
			query: query({ data: ["a"], error: new Error("boom") }),
			children,
			empty,
		});
		expect(container.textContent).toContain("a");
		expect(queryByRole("button", retry)).toBeNull();
	});

	it("retries through refetch and passes a title to the default error", () => {
		let calls = 0;
		const { getByRole, container } = render(Boundary, {
			query: query({ error: { status: 500 }, refetch: () => calls++ }),
			children,
			errorTitle: "Could not load the invoices",
		});
		getByRole("button", retry).click();
		expect(calls).toBe(1);
		expect(container.textContent).toContain("Could not load the invoices");
	});
});

describe("QueryError by status (#2489)", () => {
	const online = spyOn(navigator, "onLine", "get");
	afterEach(() => online.mockReturnValue(true));

	it.each([
		[{ status: 401 }, "Your session ended", false],
		[{ status: 403 }, "No access", false],
		[{ status: 404 }, "Not found", false],
		[{ status: 422 }, "Couldn't load this", false],
		[{ status: 500 }, "The server couldn't answer", true],
		[new TypeError("Failed to fetch"), "Couldn't reach the server", true],
		[new Error("x"), "Couldn't load this", true],
	])("%o", async (error, title, retries) => {
		const { container, queryByRole } = render(QueryError, { error, onretry: () => {} });
		expect(container.textContent).toContain(title);
		expect(queryByRole("button", retry) !== null).toBe(retries);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("says the device is offline, and shows the sentence the app meant for the user", () => {
		online.mockReturnValue(false);
		const off = render(QueryError, { error: new TypeError("x"), onretry: () => {} });
		expect(off.container.textContent).toContain("You're offline");
		off.unmount();
		const own = render(QueryError, {
			error: { status: 409, userMessage: "This invoice was already paid" },
		});
		expect(own.container.textContent).toContain("This invoice was already paid");
	});
});
