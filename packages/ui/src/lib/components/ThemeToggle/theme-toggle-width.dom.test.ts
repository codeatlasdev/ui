import { afterEach, expect, it } from "bun:test";
import { unlayer } from "../../../../tests/_helpers/css.ts";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ThemeToggle from "./ThemeToggle.svelte";

const sheets: HTMLStyleElement[] = [];
afterEach(() => {
	for (const s of sheets.splice(0)) s.remove();
});

// #2861: the button that no longer stretches in a column also lost the width its bar gives it (44 to 18 px in
// DocsHeader), and its touch area went past the edge of a phone.
it("is as wide as its icon, unless what holds it says how wide", () => {
	const host = document.head.appendChild(document.createElement("style"));
	host.textContent = ".bar-button { width: 44px; }";
	const { container } = render(ThemeToggle, { class: "bar-button" });
	sheets.push(host, unlayer(".ca-theme-toggle__icon"));
	const button = container.querySelector("button") as HTMLElement;
	expect(getComputedStyle(button).width).toBe("44px");
	button.classList.remove("bar-button");
	expect(getComputedStyle(button).width).toBe("fit-content");
});
