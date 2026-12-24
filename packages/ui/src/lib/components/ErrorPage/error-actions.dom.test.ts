import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./ErrorActions.test.svelte";

describe("ErrorActions (#2843)", () => {
	it("reaches every error screen, and a screen's own actions wins", () => {
		const { container } = render(Harness);
		const [query, route, own] = [...container.querySelectorAll(".ca-error-page")];
		expect(query.textContent).toContain("Report");
		expect(route.textContent).toContain("Report");
		expect(own.textContent).toContain("Own");
		expect(own.textContent).not.toContain("Report");
	});
});
