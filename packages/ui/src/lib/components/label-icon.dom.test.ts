import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { applySheet } from "../../../tests/_helpers/dom-layer/sheet.ts";

// #3077: an icon written inside a control's label gets the geometry of the `leading` slot. happy-dom lays nothing
// out, so this pins the rule that does it; the pixels are checked in a browser.
const cleanups: (() => void)[] = [];
beforeAll(() => {
	cleanups.push(applySheet(new URL("../styles/tokens.css", import.meta.url)));
	cleanups.push(applySheet(new URL("./Button/label-icon.css", import.meta.url)));
});
afterAll(() => {
	for (const c of cleanups) c();
	document.body.replaceChildren();
});

const LABELS = [
	"ca-btn__label",
	"ca-tabs-trigger__label",
	"ca-badge__label",
	"ca-dropdown-item__label",
	"ca-navmenu__label",
];

function styleOf(cls: string, inner: string) {
	document.body.innerHTML = `<button><span class="${cls}">${inner}</span></button>`;
	return getComputedStyle(document.querySelector("span") as HTMLElement);
}

describe("an icon in a label", () => {
	it.each(LABELS)("%s centres a direct svg child on the text", (cls) => {
		const s = styleOf(cls, "<svg></svg> Back");
		expect([s.display, s.alignItems]).toEqual(["inline-flex", "center"]);
	});

	it("leaves a label with no icon as text", () => {
		expect(styleOf("ca-btn__label", "Delete <b>3</b> files").display).not.toBe("inline-flex");
	});
});
