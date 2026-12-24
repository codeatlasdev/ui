// What the audit of the docs site called broken and the picture showed was not, each with the case it must still report.
import { afterAll, afterEach, beforeEach, describe, expect, it } from "bun:test";
import { layoutFromDataRect } from "../../../../tests/_helpers/data-rect.ts";
import {
	holdWindowSize,
	releaseWindowSize,
} from "../../../../tests/_helpers/dom-layer/window-size.ts";
import { detect } from "../detectors.ts";
import { craftInPage } from "./colorless-screen.ts";
import { overlappingInPage } from "./overlapping.ts";
import { detectPage } from "./page.ts";

const restore = layoutFromDataRect();
afterAll(restore);
const realStyle = globalThis.getComputedStyle;
const realRects = Element.prototype.getClientRects;
beforeEach(() => {
	Element.prototype.getClientRects = function (this: Element) {
		return [this.getBoundingClientRect()] as unknown as DOMRectList;
	};
});
afterEach(() => {
	Element.prototype.getClientRects = realRects;
	globalThis.getComputedStyle = realStyle;
	// Stubs of what `installSelector` defines: left behind, it would not define the real ones.
	const w = window as unknown as { __caSel?: unknown; __caSeen?: unknown };
	delete w.__caSel;
	delete w.__caSeen;
	releaseWindowSize();
	document.body.replaceChildren();
});

const page = (html: string) => {
	document.body.innerHTML = html;
};
const found = async (detector: string) => (await detect(window, { only: [detector] })).length;
// The browser's answer for the content of a closed `<details>`: it has boxes, and nothing paints it.
const hide = () => {
	for (const el of document.querySelectorAll("[data-closed], [data-closed] *"))
		(el as Element & { checkVisibility: () => boolean }).checkVisibility = () => false;
};

describe("content that is not painted", () => {
	it("is not a neighbour of a small link (the contents list of a closed disclosure)", async () => {
		const toc = (attr: string) =>
			page(`<p data-r="0 0 300 20"><a href="#a" data-r="20 156 40 16">Display</a></p>
				<ul ${attr} data-r="0 130 300 40"><li data-r="0 130 300 40"><a href="#b" data-r="20 138 300 40">Usage</a></li></ul>`);
		toc("data-closed");
		hide();
		expect((await detectPage(window, { only: ["target-size"] })).length).toBe(0);
		toc("");
		expect((await detectPage(window, { only: ["target-size"] })).length).toBe(1);
	});
});

describe("sibling-overlap", () => {
	const two = (second: string) =>
		page(
			`<p data-r="0 0 400 60"><code style="display:inline;float:none" data-r="0 0 100 20">a</code><code style="display:inline;float:none" data-r="${second}">b</code></p>`
		);

	it("accepts the chips of two lines sharing their padding, not one chip over another", async () => {
		two("0 15 100 20");
		expect(await found("sibling-overlap")).toBe(0);
		two("40 2 100 20");
		expect(await found("sibling-overlap")).toBe(1);
	});
});

describe("row-alignment", () => {
	const rows = (cells: (i: number) => string) =>
		page(
			`<ul data-r="0 0 400 300">${[0, 1, 2]
				.map((i) => `<li class="r" data-r="0 ${i * 100} 400 90">${cells(i)}</li>`)
				.join("")}</ul>`
		);
	const value = (x: number, y: number) => `<div class="v" data-r="${x} ${y + 40} 100 20">yes</div>`;

	it("measures the cell, not the bold word that fills it", async () => {
		const bold = `<td class="v" data-r="20 0 350 30"><strong style="display:inline" data-r="36 0 50 20">no</strong></td>`;
		rows(
			(i) =>
				`<div class="v" data-r="20 ${i * 100} 350 20">Name</div>${i === 1 ? bold.replaceAll(" 0 ", ` ${140} `) : value(20, i * 100)}`
		);
		expect(await found("row-alignment")).toBe(0);
		rows(
			(i) =>
				`<div class="v" data-r="20 ${i * 100} 350 20">Name</div>${value(i === 1 ? 60 : 20, i * 100)}`
		);
		expect(await found("row-alignment")).toBe(1);
	});
});

describe("proportional-digits", () => {
	it("leaves code, hidden text and a number in a sentence alone", async () => {
		page(`<pre data-r="0 0 300 40"><span data-r="0 0 40 20">42000</span></pre>
			<div class="ca-sr-only" data-r="0 40 300 40"><b data-r="0 40 40 20">$42k</b></div>
			<p data-r="0 80 300 40">Zoom to <strong style="display:inline" data-r="70 80 40 20">10%</strong> at most.</p>`);
		expect(await found("proportional-digits")).toBe(0);
		page(`<div data-r="0 0 300 40"><span data-r="0 0 40 20">42000</span></div>`);
		expect(await found("proportional-digits")).toBe(1);
	});
});

describe("lonely-kpi", () => {
	const tiles = (labels: string[]) =>
		page(
			`<div class="${labels[0] === "hours" ? "countdown" : "stats"}" data-r="0 0 600 100">${labels
				.map(
					(l, i) =>
						`<div style="background-color:rgb(240,240,240)" data-r="${i * 200} 0 190 100"><span style="font-size:32px" data-r="${i * 200} 0 60 40">03</span><span data-r="${i * 200} 40 60 20">${l}</span></div>`
				)
				.join("")}</div>`
		);

	it("leaves a countdown, not two numbers that stand alone", async () => {
		tiles(["hours", "minutes", "seconds"]);
		expect(await found("lonely-kpi")).toBe(0);
		tiles(["Orders", "Customers", "Refunds"]);
		expect(await found("lonely-kpi")).toBe(3);
	});
});

describe("colorless-screen", () => {
	const screen = (bar: string) => {
		holdWindowSize(1280);
		document.body.innerHTML = `<main><h1>Money</h1><p>${"owed by the cafes this month ".repeat(6)}</p>${bar}</main>`;
		globalThis.getComputedStyle = ((el: Element) => {
			const bg = el.getAttribute("data-bg");
			const cs = realStyle.call(window, el);
			return bg
				? new Proxy(cs, { get: (t, k) => (k === "backgroundColor" ? bg : Reflect.get(t, k)) })
				: cs;
		}) as typeof getComputedStyle;
		(window as unknown as { __caSeen: () => boolean }).__caSeen = () => true;
		(window as unknown as { __caSel: () => string }).__caSel = () => "main";
		return craftInPage().length;
	};

	it("counts a bar that draws data as colour, not a dot", () => {
		expect(screen(`<i data-bg="oklch(0.51 0.14 40)" data-r="0 0 200 22"></i>`)).toBe(0);
		expect(screen(`<i data-bg="oklch(0.51 0.14 40)" data-r="0 0 10 10"></i>`)).toBe(1);
	});
});

describe("optical-center", () => {
	it("leaves a word of a sentence that opens a tooltip: it paints no box to sit in", async () => {
		const real = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = (() => ({
			measureText: () => ({ actualBoundingBoxAscent: 8, fontBoundingBoxAscent: 10 }),
		})) as unknown as typeof real;
		try {
			const button = (style: string) =>
				page(
					`<button style="line-height:19px;padding:0;border:0;${style}" data-r="0 0 150 19"><span data-r="0 0 150 16">hover this text</span></button>`
				);
			button("background-color:transparent");
			expect(await found("optical-center")).toBe(0);
			button("background-color:rgb(230, 230, 230)");
			expect(await found("optical-center")).toBe(1);
		} finally {
			HTMLCanvasElement.prototype.getContext = real;
		}
	});
});

describe("line-length on a phone", () => {
	it("has no shortest line: the column is as wide as the screen lets it be", async () => {
		const realRange = document.createRange.bind(document);
		// 40 characters a line.
		document.createRange = () => {
			let at = 0;
			return {
				setStart: (_: Node, i: number) => (at = i),
				setEnd: () => {},
				selectNodeContents: () => {},
				getClientRects: () => [new DOMRect(0, Math.floor(at / 40) * 20, 8, 20)],
			} as unknown as Range;
		};
		try {
			const run = async (width: number) => {
				holdWindowSize(width);
				page(`<p data-r="0 0 ${Math.min(width - 48, 340)} 80">${"word ".repeat(32)}</p>`);
				const n = (await detectPage(window, { only: ["line-length"] })).length;
				releaseWindowSize();
				return n;
			};
			expect(await run(390)).toBe(0);
			expect(await run(1280)).toBe(1);
		} finally {
			document.createRange = realRange;
		}
	});
});
