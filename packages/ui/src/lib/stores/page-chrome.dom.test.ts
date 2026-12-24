import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { barInsets } from "./bar-insets.svelte.ts";
import { startChromeSync } from "./chrome-sync.ts";

const frame = () => new Promise(requestAnimationFrame);
let stop: (() => void) | undefined;
afterEach(() => {
	stop?.();
	mock.restore();
	document.head.querySelector('meta[name="theme-color"]')?.remove();
});

/** The colours painted on the module's one canvas, which it keeps from the first sample on. */
const painted: string[] = [];
const canvas = {
	clearRect() {},
	fillRect() {},
	getImageData: () => ({ data: [0, 0, 0, 255] }),
	set fillStyle(color: string) {
		painted.push(color);
	},
};

describe("what a scroll costs and what it colours (#2866)", () => {
	it("a bar that did not move writes nothing on the page", async () => {
		const bar = document.body.appendChild(document.createElement("div"));
		bar.style.position = "fixed";
		spyOn(bar, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 390, 48));
		stop = barInsets.register(bar, "top");
		const root = document.documentElement.style;
		expect(root.getPropertyValue("--ca-inset-top")).toBe("48px");
		const write = spyOn(root, "setProperty");
		window.dispatchEvent(new Event("scroll"));
		await frame();
		await frame();
		expect(write).not.toHaveBeenCalled();
	});

	it("under the scrim of a layer the status bar is as dim as the page", async () => {
		document.body.innerHTML = "<dialog></dialog>";
		const dialog = document.querySelector("dialog") as HTMLDialogElement;
		spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(canvas as never);
		const style = globalThis.getComputedStyle;
		spyOn(globalThis, "getComputedStyle").mockImplementation((el, pseudo) => {
			if (pseudo === "::backdrop") return { backgroundColor: "rgba(0, 0, 0, 0.4)" } as never;
			if (el === dialog) return { backgroundColor: "rgb(9, 9, 9)" } as never;
			if (el === document.documentElement)
				return { backgroundColor: "rgb(250, 250, 250)" } as never;
			return style(el, pseudo);
		});
		document.elementFromPoint = () => dialog;
		for (const [top, expected] of [
			[300, ["rgb(250, 250, 250)", "rgba(0, 0, 0, 0.4)"]],
			[0, ["rgb(9, 9, 9)"]],
		] as const) {
			spyOn(dialog, "getBoundingClientRect").mockReturnValue(new DOMRect(0, top, 390, 500));
			stop = startChromeSync();
			await frame();
			await frame();
			stop();
			expect(painted.splice(0)).toEqual([...expected]);
		}
	});

	it("the status bar takes the colour of a bar, not of a button or an open list on it", async () => {
		document.body.innerHTML =
			'<header style="background-color: rgb(1, 2, 3)"><button style="background-color: rgb(255, 99, 0)"><b>Go</b></button><div popover="manual" style="background-color: rgb(255, 99, 0)"><i>Row</i></div></header>';
		spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(canvas as never);
		for (const [under, color] of [
			["i", "rgb(1, 2, 3)"],
			["b", "rgb(1, 2, 3)"],
		] as const) {
			document.elementFromPoint = () => document.querySelector(under);
			stop = startChromeSync();
			await frame();
			await frame();
			stop();
			expect(painted.every((c) => c === color)).toBe(true);
		}
		expect(painted.length).toBeGreaterThan(0);
	});
});
