import { afterEach, describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./PageFilters.test.svelte";

stubPopoverApi();
const realMatchMedia = window.matchMedia;
afterEach(() => {
	window.matchMedia = realMatchMedia;
});

/** A phone: every `max-width` query matches. */
function asPhone() {
	window.matchMedia = ((query: string) => ({
		matches: query.includes("max-width"),
		media: query,
		onchange: null,
		addEventListener() {},
		removeEventListener() {},
		addListener() {},
		removeListener() {},
		dispatchEvent: () => false,
	})) as typeof window.matchMedia;
}

describe("PageShell filters (#1830)", () => {
	it("open in a sheet on a phone, with Clear and Done", async () => {
		asPhone();
		const { container } = render(Harness);
		await click(byRole(container, "button", { name: /^Filters/ }));
		const sheet = await until(() =>
			document.querySelector<HTMLDialogElement>("dialog.ca-sheet[open]")
		);
		expect(byRole(sheet, "checkbox", { name: "Open only" })).toBeTruthy();
		await click(byRole(sheet, "button", { name: "Clear filters" }));
		expect(container.querySelector("[data-testid='cleared']")?.textContent).toBe("1");
		// Nothing active any more: Clear goes, Done stays.
		await until(() => !sheet.textContent?.includes("Clear filters") || null);
		expect(await checkA11y(sheet)).toHaveNoViolations();
		await click(byRole(sheet, "button", { name: "Done" }));
		await until(() => !sheet.open || null);
	});
});
