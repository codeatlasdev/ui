import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { q } from "../../../../tests/_helpers/dom";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Kbd from "./Kbd.svelte";

const text = (t: string) => createRawSnippet(() => ({ render: () => `<span>${t}</span>` }));

describe("Kbd", () => {
	it("renders a <kbd> element with its content", async () => {
		const screen = render(Kbd, { children: text("⌘K") });
		expect(q(screen.container, "kbd").textContent).toBe("⌘K");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("renders an empty kbd without children", () => {
		const screen = render(Kbd, {});
		expect(q(screen.container, "kbd").textContent).toBe("");
	});

	it("merges a custom class", () => {
		const screen = render(Kbd, { children: text("Esc"), class: "custom" });
		expect(q(screen.container, "kbd").classList.contains("custom")).toBe(true);
	});
});
