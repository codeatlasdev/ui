import { describe, expect, it } from "bun:test";
import { render } from "svelte/server";
import Harness from "./Accordion.test.svelte";

describe("a panel that is open from the start, on the server", () => {
	it("is in the HTML open, and only the closed one is hidden", () => {
		const panels =
			render(Harness).body.match(/<div[^>]*ca-(accordion-item|collapsible)__content[^>]*>/g) ?? [];
		expect(panels.map((tag) => /\shidden[\s=>]/.test(tag))).toEqual([false, true, false]);
		expect(panels.join()).not.toContain("data-moved");
	});
});
