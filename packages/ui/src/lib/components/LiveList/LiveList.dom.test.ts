import { describe, expect, it } from "bun:test";
import { createRawSnippet, flushSync } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import LiveList from "./LiveList.svelte";

const item = createRawSnippet((row: () => string) => ({ render: () => `<span>${row()}</span>` }));
const rows = () => [...document.querySelectorAll(".ca-live-list__item")];

describe("LiveList rows", () => {
	it("marks a row that arrives, not the ones there at mount", async () => {
		const screen = render(LiveList, { items: ["a", "b"], item, label: "Log" } as never);
		flushSync();
		expect(rows().map((r) => r.hasAttribute("data-new"))).toEqual([false, false]);
		await screen.rerender({ items: ["a", "b", "c"] });
		flushSync();
		expect(rows().map((r) => r.hasAttribute("data-new"))).toEqual([false, false, true]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
