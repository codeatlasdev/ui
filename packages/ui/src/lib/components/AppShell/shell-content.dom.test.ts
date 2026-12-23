import { afterEach, describe, expect, it } from "bun:test";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import { componentTokens } from "../../theme/components.ts";

let undo = () => {};
afterEach(() => {
	undo();
	document.body.innerHTML = "";
});

/** The content region's computed style when the page is `page`. */
function content(page: string, shell = "ca-shell") {
	const tokens = document.head.appendChild(document.createElement("style"));
	// happy-dom drops `ca.tokens`: the two gutter tokens are declared here.
	tokens.textContent = ":root { --ca-page-pt: 20px; --ca-page-px: 24px; --ca-page-px-sm: 16px }";
	const sheets = [() => tokens.remove(), applySheet(new URL("./app-shell.css", import.meta.url))];
	undo = () => sheets.forEach((remove) => remove());
	document.body.innerHTML = `<div class="${shell}"><main class="ca-shell__content">${page}</main></div>`;
	const style = getComputedStyle(document.querySelector("main") as HTMLElement);
	return {
		overflowY: style.overflowY,
		padded: style.paddingLeft !== "" && style.paddingLeft !== "0px",
	};
}

describe("shell content region", () => {
	it("scrolls a plain page", () => {
		expect(content("<div>feed</div>").overflowY).toBe("auto");
	});

	it("adds the gutter only when the theme asks, so a padded app keeps one", () => {
		expect(componentTokens({ page: { gutter: true } })).toEqual({ "--ca-shell-gutter": "1" });
		expect(componentTokens({ page: { gutter: false } })).toEqual({ "--ca-shell-gutter": "0" });
		expect(componentTokens({})).toEqual({});
	});

	// happy-dom does not compute a `calc()` of numbers: only "never 0 without the gutter" can be read here.
	it("leaves a child's flex-shrink alone without the gutter", () => {
		content("<div>list</div>");
		expect(
			getComputedStyle(document.querySelector("main > div") as HTMLElement).flexShrink
		).not.toBe("0");
	});

	it("leaves a PageShell its own gutter", () => {
		const page = content('<div class="ca-page-shell"></div>');
		expect(page).toEqual({ overflowY: "auto", padded: false });
	});

	for (const own of ["ca-app-list", "ca-app-form", "ca-app-settings"])
		it(`leaves the scroll to .${own}`, () => {
			expect(content(`<div class="${own}"></div>`).overflowY).not.toBe("auto");
		});

	it("lets a page take the whole region with data-ca-page", () => {
		const page = content('<div data-ca-page="bleed"></div>');
		expect(page.overflowY).not.toBe("auto");
		expect(page.padded).toBe(false);
	});

	it("never pads or scrolls the layer over a stage", () => {
		const page = content("<div>panel</div>", "ca-shell ca-shell--stage");
		expect(page.overflowY).not.toBe("auto");
		expect(page.padded).toBe(false);
	});
});
