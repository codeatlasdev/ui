import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./TabsCount.test.svelte";

describe("TabsTrigger count (#2691)", () => {
	it("shows grouped digits and zero in the tab's name, and nothing without the prop", async () => {
		const { getAllByRole, container } = render(Harness);
		const [open, done, all] = getAllByRole("tab");
		expect(open!.textContent).toContain("1,234");
		expect(done!.querySelector(".ca-tabs-trigger__count")?.textContent).toBe("0");
		expect(all!.querySelector(".ca-tabs-trigger__count")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
