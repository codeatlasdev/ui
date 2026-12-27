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

const TRIMMED = ["ca-btn__label", "ca-tabs-trigger__label", "ca-badge__label"];

describe("an icon in a label", () => {
	// Pixels are checked in a browser: trimmed text needs the icon on its capitals, the rest centres the line.
	it.each(LABELS)("%s lays a child icon beside the text", (cls) => {
		const s = styleOf(cls, "<svg></svg> Back");
		const align = TRIMMED.includes(cls) ? "baseline" : "center";
		expect([s.display, s.alignItems]).toEqual(["inline-flex", align]);
	});

	it.each(["<img alt=''> Back", "<span><svg></svg></span> Back", "<i><img alt=''></i> Back"])(
		"covers %s",
		(inner) => {
			expect(styleOf("ca-btn__label", inner).display).toBe("inline-flex");
		}
	);

	it("leaves a label with no icon as text", () => {
		expect(styleOf("ca-btn__label", "Delete <b>3</b> files").display).not.toBe("inline-flex");
	});
});
