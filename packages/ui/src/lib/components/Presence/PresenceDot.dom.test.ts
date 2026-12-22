import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import PresenceDot from "./PresenceDot.svelte";

// One colour for every tone, as in greyscale: only the shape is left to tell the states apart (#2396).
const paint = (state: "online" | "idle" | "offline") => {
	const { container } = render(PresenceDot, { state });
	// happy-dom applies no rule inside `@layer`: the component's own CSS, unwrapped.
	const css = [...document.head.querySelectorAll("style")].find((s) =>
		s.textContent!.includes(".ca-presence")
	)!.textContent!;
	const sheet = document.head.appendChild(document.createElement("style"));
	sheet.textContent = css
		.replace(/@layer [^{;]+;/g, "")
		.replace(/@layer ca\.components \{([\s\S]*)\}/, "$1");
	for (const tone of ["semantic-success", "semantic-warning", "outline-default"])
		document.documentElement.style.setProperty(`--ca-${tone}`, "rgb(90, 90, 90)");
	document.documentElement.style.setProperty("--ca-bg-body", "rgb(255, 255, 255)");
	const style = getComputedStyle(container.querySelector(".ca-presence")!);
	const out = { fill: style.background, box: `${style.width} ${style.height}` };
	document.documentElement.removeAttribute("style");
	sheet.remove();
	return out;
};

describe("PresenceDot", () => {
	it("tells the three states apart without colour, in one box (#2396)", () => {
		const [online, idle, offline] = (["online", "idle", "offline"] as const).map(paint);
		expect(new Set([online.fill, idle.fill, offline.fill]).size).toBe(3);
		expect(new Set([online.box, idle.box, offline.box]).size).toBe(1);
	});

	it("names each state", async () => {
		const screen = render(PresenceDot, { state: "idle" });
		expect(screen.getByRole("img", { name: "Away" })).not.toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
