import { afterEach, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Timeline from "./Timeline.svelte";

const css = readFileSync(new URL("./timeline.css", import.meta.url), "utf8")
	.replace(/\/\*[\s\S]*?\*\//g, "")
	.replace(/@layer [\w., ]+;/, "")
	.replace(/@layer ca\.components \{([\s\S]*)\}/, "$1");
const sheet = document.createElement("style");
afterEach(() => sheet.remove());

// #2847: an unbroken URL made the text column as wide as the URL and the page scrolled sideways.
describe("Timeline long text (#2847)", () => {
	it("lets the text column shrink and break a word that does not fit", () => {
		sheet.textContent = css;
		document.head.append(sheet);
		const { container } = render(Timeline, {
			items: [{ label: "Link", meta: "10:00", description: `https://x.com/${"a".repeat(90)}` }],
		});
		const content = getComputedStyle(container.querySelector(".ca-timeline__content")!);
		expect([content.minWidth, content.overflowWrap]).toEqual(["0", "anywhere"]);
	});
});

// A step still to come was a dark dot on a dark card.
describe("Timeline pending marker", () => {
	it("draws its edge with the 3:1 control outline, hollow", () => {
		sheet.textContent = css;
		document.head.append(sheet);
		document.documentElement.style.setProperty("--ca-outline-control", "rgb(1, 2, 3)");
		const { container } = render(Timeline, { items: [{ label: "Next" }] });
		const dot = getComputedStyle(container.querySelector(".ca-timeline__dot")!);
		expect([dot.borderColor, dot.background]).toEqual(["rgb(1, 2, 3)", ""]);
		document.documentElement.removeAttribute("style");
	});
});
