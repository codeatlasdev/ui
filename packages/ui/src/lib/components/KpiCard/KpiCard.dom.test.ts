import { describe, expect, it } from "bun:test";
import { Send } from "@lucide/svelte";
import { createRawSnippet } from "svelte";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import KpiCard from "./KpiCard.svelte";
import IconSnippet from "./KpiIconSnippet.test.svelte";

// #1807: `icon` takes the icon component or a snippet. A snippet used to be rendered as a component, and
// Svelte threw invalid_snippet_arguments, taking the whole route down.
describe("icon prop: component or snippet", () => {
	it("an inline {#snippet icon()} renders in KpiCard and EmptyState", () => {
		const screen = render(IconSnippet, {});
		expect(screen.container.querySelector("[data-testid=kpi-icon]")).not.toBeNull();
		expect(screen.container.querySelector("[data-testid=empty-icon]")).not.toBeNull();
	});

	it("the icon component still gets its size", () => {
		const screen = render(KpiCard, { title: "Sent", value: 12, icon: Send });
		expect(screen.container.querySelector("svg.lucide-send")?.getAttribute("width")).toBe("16");
	});

	it("a raw snippet (createRawSnippet) renders too", () => {
		const icon = createRawSnippet(() => ({ render: () => `<svg data-testid="raw"></svg>` }));
		const screen = render(KpiCard, { title: "Sent", value: 12, icon });
		expect(screen.container.querySelector("[data-testid=raw]")).not.toBeNull();
	});
});
