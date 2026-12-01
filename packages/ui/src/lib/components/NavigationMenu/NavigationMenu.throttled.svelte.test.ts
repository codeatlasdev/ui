import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { SLOW_FLOW } from "../../../../tests/settled";
import Harness from "./NavigationMenu.test.svelte";

// #1569: 'a press outside closes it' failed in a full browser run (a starved CPU) with the panel
// still mounted. Same flow as NavigationMenu.svelte.test.ts under CDP CPU throttling. The cause was the
// harness: the "After" button sat under the open panel, so the "outside" press was a press on the panel
// (padding or a link, depending on timing). It now sits far from the menu.
const trigger = (name: string) => page.getByRole("button", { name, exact: true });
const link = (name: string) => page.getByRole("link", { name: new RegExp(`^${name}`) });

describe.each([40, 150])("NavigationMenu %dx throttle, closing (#1569)", (rate) => {
	beforeEach(async () => {
		await cdp().send("Emulation.setCPUThrottlingRate", { rate });
	});
	afterEach(async () => {
		await cdp().send("Emulation.setCPUThrottlingRate", { rate: 1 });
	});

	it(
		"a link and a press outside close the panel",
		async () => {
			await render(Harness);
			await trigger("Products").click();
			await link("Automation").click();
			await expect.element(link("Automation")).not.toBeInTheDocument();
			await trigger("Products").click();
			await expect.element(link("Analytics")).toBeVisible();
			await page.getByRole("button", { name: "After" }).click();
			await expect.element(link("Analytics")).not.toBeInTheDocument();
		},
		2 * SLOW_FLOW
	);
});
