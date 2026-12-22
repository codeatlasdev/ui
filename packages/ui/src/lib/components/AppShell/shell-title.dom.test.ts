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
async function titleHidden(width: number, mobileBreakpoint?: number, title = "Deals") {
	happy.setViewport({ width, height: 800 });
	const style = document.head.appendChild(document.createElement("style"));
	style.dataset.test = "";
	style.textContent = css;
	const { container } = render(Shell, { navigation: "rail", title, mobileBreakpoint });
	const shell = container.querySelector(".ca-shell") as HTMLElement;
	if (mobileBreakpoint) await until(() => shell.dataset.caShell);
	const h1 = container.querySelector("h1") as HTMLElement;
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
	it("a title the bar does not show stays on the page (#2419)", async () => {
		expect(await titleHidden(390, undefined, "Renewal of Acme Corp")).toBe(false);
		expect(await titleHidden(390, undefined, "deals ")).toBe(true);
	});
	it("without the prop: visible from 900px", async () => {
		expect(await titleHidden(950)).toBe(false);
	});
});

const layout = readFileSync(
	new URL("../StickyActions/sticky-actions-layout.css", import.meta.url),
	"utf8"
).replace(/@layer[^;{]*;|@layer[^{]*\{|\}\s*$/g, "");

/** A shell with a `Screen` and a `StickyActions`, at this width. */
async function bars(width: number, mobileBreakpoint: number) {
	happy.setViewport({ width, height: 800 });
	const style = document.head.appendChild(document.createElement("style"));
	style.dataset.test = "";
	style.textContent = layout;
	const { container } = render(Shell, { navigation: "rail", bars: true, mobileBreakpoint });
	const shell = container.querySelector(".ca-shell") as HTMLElement;
	await until(() => shell.dataset.caShell);
	const bar = [...container.querySelectorAll<HTMLElement>(".ca-sticky-actions")].at(-1)!;
	bar.classList.add("restyle"); // happy-dom keeps a computed style until the element itself changes
	return {
		inline: getComputedStyle(bar).position === "static",
		primaryInHeader: !!container.querySelector(".ca-screen__actions [data-ca-primary]"),
	};
}

describe("action bars follow the shell layout (#2314)", () => {
	it("are inline and in the header on a desktop shell below 900px", async () => {
		expect(await bars(800, 768)).toEqual({ inline: true, primaryInHeader: true });
	});
	it("are bottom bars on a mobile shell from 900px up", async () => {
		expect(await bars(950, 1024)).toEqual({ inline: false, primaryInHeader: false });
	});
});
