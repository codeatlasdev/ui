import { afterEach, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Shell from "./Shell.test.svelte";

const css = readFileSync(new URL("../../styles/utilities.css", import.meta.url), "utf8");
const happy = (
	window as unknown as { happyDOM: { setViewport(v: { width: number; height: number }): void } }
).happyDOM;
const initial = { width: window.innerWidth, height: window.innerHeight };
afterEach(() => {
	happy.setViewport(initial);
	document.head.querySelector("style[data-test]")?.remove();
});

/** Whether the page `<h1>` is hidden by the shell at this width. */
async function titleHidden(width: number, mobileBreakpoint?: number) {
	happy.setViewport({ width, height: 800 });
	const style = document.head.appendChild(document.createElement("style"));
	style.dataset.test = "";
	style.textContent = css;
	const { container } = render(Shell, { navigation: "rail", title: "Orders", mobileBreakpoint });
	const shell = container.querySelector(".ca-shell") as HTMLElement;
	if (mobileBreakpoint) await until(() => shell.dataset.caShell);
	const h1 = container.querySelector("h1.ca-sr-only--shell") as HTMLElement;
	return getComputedStyle(h1).position === "absolute";
}

describe("page title follows the shell layout (#2314)", () => {
	it("is visible on a desktop shell below 900px", async () => {
		expect(await titleHidden(800, 768)).toBe(false);
	});
	it("is hidden on a mobile shell from 900px up", async () => {
		expect(await titleHidden(950, 1024)).toBe(true);
	});
	it("without the prop: hidden below 900px", async () => {
		expect(await titleHidden(800)).toBe(true);
	});
	it("without the prop: visible from 900px", async () => {
		expect(await titleHidden(950)).toBe(false);
	});
});
