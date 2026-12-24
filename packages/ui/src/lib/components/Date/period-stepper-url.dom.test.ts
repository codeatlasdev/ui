import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import {
	byRole,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../../i18n/state.svelte.ts";
import Harness from "./PeriodStepperUrl.test.svelte";

// #2511: the period lives in the URL, so a link opens the same month and Back returns to the one before.
describe("PeriodStepper bound to the URL", () => {
	beforeEach(() => setLocale("en"));
	afterEach(() => history.replaceState(null, "", "/"));

	it("reads it, writes it on a step and follows Back", async () => {
		history.replaceState(null, "", "/?month=2026-03-01");
		const { container } = render(Harness);
		const label = () => container.querySelector(".ca-period__label")?.textContent;
		expect(label()).toBe("March 2026");
		await click(byRole(container, "button", { name: "Next month" }));
		await until(() => location.search === "?month=2026-04-01" || null);
		expect(label()).toBe("April 2026");
		history.pushState(null, "", "/?month=2025-12-01");
		dispatchEvent(new PopStateEvent("popstate"));
		flushSync();
		expect(label()).toBe("December 2025");
	});
});
