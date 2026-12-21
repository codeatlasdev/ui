import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { detectPage } from "./page.ts";

// #1850: a menu closed with Escape must give focus back to its trigger. The menu here is plain DOM: a click opens it
// and focuses its first item, Escape closes it and then either refocuses the trigger or drops focus (what a close
// that runs a focus-resetting navigation does, #1844). A disclosure next to it ignores Escape. happy-dom lays
// nothing out: a shown element gets a box, a `hidden` one none.
afterEach(() => {
	mock.restore();
	document.body.replaceChildren();
});

function menu(restore: boolean) {
	document.body.innerHTML = `<main><button id="t" aria-haspopup="menu" aria-expanded="false" aria-controls="m">Display options</button><div id="m" role="menu" hidden><button role="menuitem">Compact</button></div><button id="d" aria-expanded="false" aria-controls="p">Details</button><div id="p" hidden>More</div></main>`;
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		return this.closest("[hidden]") ? new DOMRect() : new DOMRect(0, 0, 120, 32);
	});
	const $ = (id: string) => document.getElementById(id) as HTMLElement;
	const toggle = (b: HTMLElement, p: HTMLElement, open: boolean) => {
		p.hidden = !open;
		b.setAttribute("aria-expanded", String(open));
	};
	$("t").onclick = () => {
		toggle($("t"), $("m"), true);
		($("m").firstElementChild as HTMLElement).focus();
	};
	$("m").onkeydown = (e) => {
		if (e.key !== "Escape") return;
		toggle($("t"), $("m"), false);
		if (restore) $("t").focus();
		else (document.activeElement as HTMLElement).blur();
	};
	$("d").onclick = () => toggle($("d"), $("p"), $("p").hidden === true);
}
const found = async () =>
	(await detectPage(window, { only: ["focus-return"] })).map((f) => f.message);

describe("focus-return (#1850)", () => {
	it("reports a menu whose Escape drops focus on the body", async () => {
		menu(false);
		expect(await found()).toEqual([
			'Escape closed the popup of <button> "Display options" and focus went to <body>, not back to it',
		]);
	});

	it("passes a menu that gives focus back, and closes what Escape does not", async () => {
		menu(true);
		expect(await found()).toEqual([]);
		expect(document.getElementById("p")?.hidden).toBe(true);
		expect(document.querySelector("[data-ca-fr]")).toBeNull();
	});
});

describe("focus-return is opt-in (#2122)", () => {
	it("runs only when only names it", async () => {
		menu(false);
		const all = await detectPage(window);
		expect(all.some((f) => f.detector === "focus-return")).toBe(false);
		expect((await detectPage(window, { only: ["focus-return"] })).length).toBeGreaterThan(0);
	});
});
