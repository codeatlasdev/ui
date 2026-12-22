import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import AuthLayout from "./AuthLayout.svelte";

// happy-dom applies no rule inside `@layer` or behind a scoped class: read the panel rule of the source.
const source = readFileSync(new URL("./AuthLayout.svelte", import.meta.url), "utf8");
const panelRule = source.match(/\n {4}\.ca-auth__panel \{[^}]*\}/)?.[0] ?? "";

/** The flex-basis of the side panel with `variable` set on an ancestor. */
function basis(variable: string | undefined, panelSide: "left" | "right", panelBleed: boolean) {
	const sheet = document.createElement("style");
	sheet.textContent = panelRule;
	document.head.append(sheet);
	if (variable) document.body.style.setProperty("--ca-auth-panel-width", variable);
	const { container, unmount } = render(AuthLayout, { panelSide, panelBleed });
	const out = getComputedStyle(container.querySelector(".ca-auth__panel")!).flex;
	unmount();
	sheet.remove();
	document.body.removeAttribute("style");
	return out;
}

describe("AuthLayout panel width (#2394)", () => {
	for (const side of ["left", "right"] as const)
		for (const bleed of [false, true])
			it(`follows --ca-auth-panel-width (${side}${bleed ? ", bleed" : ""})`, () => {
				expect(basis("50%", side, bleed)).toBe("0 0 50%");
			});

	it("is 44% without it", () => {
		expect(basis(undefined, "left", false)).toBe("0 0 44%");
	});
});
