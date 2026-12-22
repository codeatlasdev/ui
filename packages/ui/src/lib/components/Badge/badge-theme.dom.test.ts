import { afterEach, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { defineTheme, type ThemeDefinition, themeCSS } from "../../theme/define.js";
import Badge from "./Badge.svelte";

// The pill rules of badge.css outside their layer, which happy-dom does not apply.
const css = readFileSync(new URL("./badge.css", import.meta.url), "utf8")
	.replace(/\/\*[\s\S]*?\*\//g, "")
	.replace(/@layer [\w., ]+;/, "")
	.replace(/@layer ca\.components \{([\s\S]*)\}/, "$1");

const sheet = document.createElement("style");
afterEach(() => sheet.remove());

function box(def: Partial<ThemeDefinition>, size: "sm" | "md") {
	sheet.textContent = `:root{--ca-space-1-5:6px;--ca-space-2-5:10px}${css}${themeCSS(defineTheme(def))}`;
	document.head.append(sheet);
	const { container, unmount } = render(Badge, { tone: "neutral", size });
	const s = getComputedStyle(container.querySelector(".ca-badge")!);
	const out = {
		height: s.minHeight,
		paddingX: s.paddingLeft,
		gap: s.gap,
		weight: s.fontWeight,
		fontSize: s.fontSize,
	};
	unmount();
	return out;
}

const badge = { height: "18px", paddingX: "4px", gap: "3px", weight: 700, fontSize: "11px" };

describe("Badge theme tokens (#2403)", () => {
	for (const size of ["sm", "md"] as const)
		it(`components.badge drives the box of the ${size} pill`, () => {
			expect(box({ components: { badge } }, size)).toEqual({
				height: "18px",
				paddingX: "4px",
				gap: "3px",
				weight: "700",
				fontSize: "11px",
			});
		});

	it("keeps today's padding and gap without the key", () => {
		expect(box({}, "sm")).toMatchObject({ paddingX: "10px", gap: "6px" });
	});
});
