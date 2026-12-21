import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { applySheet } from "../../../tests/_helpers/dom-layer/sheet.ts";
import { hero } from "./hero.ts";

// #2071: base.css gives every heading --ca-text-primary, so a cover hero's title stayed dark over the photo while
// the rest of its copy took the light media colour. happy-dom does not parse oklch(), so the test sets both
// colours as rgb() on the page.
const cleanups: (() => void)[] = [];
beforeAll(() => {
	for (const sheet of ["../styles/base.css", "../styles/static.css"])
		cleanups.push(applySheet(new URL(sheet, import.meta.url)));
	document.documentElement.style.setProperty("--ca-text-primary", "rgb(20, 20, 20)");
});
afterAll(() => {
	for (const c of cleanups) c();
	document.documentElement.style.removeProperty("--ca-text-primary");
});

const titleColor = (variant: "cover" | "split") => {
	document.body.innerHTML = hero({
		title: "Coast",
		kicker: "Since 2004",
		variant,
		image: { src: "/a.jpg", alt: "" },
	});
	const section = document.querySelector<HTMLElement>(".ca-mk-hero");
	section?.style.setProperty("--ca-mk-media-fg", "rgb(250, 250, 250)");
	const title = document.querySelector(".ca-mk-hero__title") as HTMLElement;
	const kicker = document.querySelector(".ca-mk-hero__kicker") as HTMLElement;
	return { title: getComputedStyle(title).color, kicker: getComputedStyle(kicker).color };
};

describe("static hero title colour (#2071)", () => {
	it("cover: the title takes the media colour, like the rest of the copy", () => {
		const { title, kicker } = titleColor("cover");
		expect(title).toBe("rgb(250, 250, 250)");
		expect(kicker).toBe("rgb(250, 250, 250)");
	});

	it("split: the title keeps the heading colour", () => {
		expect(titleColor("split").title).toBe("rgb(20, 20, 20)");
	});
});
