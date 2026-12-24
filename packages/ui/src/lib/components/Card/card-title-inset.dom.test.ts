import { afterEach, describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Card from "./Card.svelte";

const root = document.documentElement;
afterEach(() => {
	document.head.querySelector("style[data-test]")?.remove();
	root.removeAttribute("style");
});

/** happy-dom does not apply rules inside `@layer`: the card's sheets (its own and its header's), without it. */
function applyCardCss() {
	const sheets = [...document.querySelectorAll("style")].filter((s) =>
		s.textContent?.includes(".ca-card")
	);
	const style = document.head.appendChild(document.createElement("style"));
	style.dataset.test = "";
	style.textContent = sheets
		.map((s) =>
			(s.textContent ?? "").replace(/@layer[^;{]*;|@layer[^{]*\{|\}\s*(\/\*#[\s\S]*)?$/g, "")
		)
		.join("\n");
}

/** Where the title starts: the card's padding plus the header's own. */
function inset(props: { padding?: "none"; flush?: boolean }, cardPadding: string) {
	root.style.setProperty("--ca-card-padding", cardPadding);
	root.style.setProperty("--ca-space-4", "16px");
	root.style.setProperty("--ca-space-5", "20px");
	const { container } = render(Card, { title: "Best sellers", ...props });
	applyCardCss();
	const [card, header] = [".ca-card", ".ca-card__header"].map((s) =>
		getComputedStyle(container.querySelector(s) as Element)
	);
	const top = Number.parseFloat(card.paddingTop) + Number.parseFloat(header.paddingTop || "0");
	return { top, below: header.paddingBottom };
}

describe("Card: where the title starts (#2601)", () => {
	it("is the same height with and without the card's padding", () => {
		expect(inset({}, "20px").top).toBe(20);
		expect(inset({ padding: "none" }, "20px").top).toBe(20);
		expect(inset({ flush: true }, "20px").top).toBe(20);
	});

	it("follows a theme that sets --ca-card-padding, one value or two", () => {
		expect(inset({ padding: "none" }, "28px").top).toBe(inset({}, "28px").top);
		expect(inset({ flush: true }, "12px 16px").top).toBe(inset({}, "12px 16px").top);
	});

	it("adds no room under the title", () => {
		expect(inset({ padding: "none" }, "28px").below).toBe("0px");
	});
});
