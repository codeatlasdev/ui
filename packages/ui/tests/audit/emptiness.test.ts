import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { layoutFromDataRect } from "../_helpers/data-rect.ts";

GlobalRegistrator.register();
layoutFromDataRect();
afterAll(() => GlobalRegistrator.unregister());

const { measureEmptiness } = await import("../../src/lib/testing/alive.ts");
const { detect } = await import("../../src/lib/testing/detectors.ts");

// A box is its `data-r="left top width height"` (happy-dom lays nothing out); the window is the 1568x1114 of #2239.
Object.defineProperty(window, "innerWidth", { value: 1568, configurable: true });
Object.defineProperty(window, "innerHeight", { value: 1114, configurable: true });
const tall = (px: number) =>
	Object.defineProperty(document.documentElement, "scrollHeight", {
		value: px,
		configurable: true,
	});
tall(1114);
afterEach(() => {
	document.body.replaceChildren();
	tall(1114);
});

const text = (r: string, words = "Members") => `<p data-r="${r}" style="opacity:1">${words}</p>`;
const list =
	text("300 40 400 40") +
	text("300 100 1200 60", "Ana Souza") +
	text("300 170 1200 60", "Bruno Lima");
const show = (html: string, attrs = "") =>
	(document.body.innerHTML = `<main data-r="260 0 1308 1114" ${attrs}>${html}</main>`);
const names = async () => (await measureEmptiness(window)).map((f) => f.detector);

describe("dead-area (#2239)", () => {
	it("reports a two-row list with nothing under it, with the hole's rectangle", async () => {
		show(list);
		const [f] = await measureEmptiness(window);
		// A three-row list and an unfinished screen leave the same hole: it says where to look, it does not call it broken.
		expect(f).toMatchObject({ detector: "dead-area", severity: "warn" });
		expect(f.rect).toMatchObject({ x: 260, width: 1312 });
		expect(f.rect?.y).toBeGreaterThanOrEqual(230);
	});

	it("accepts the same list with an aside and a next step under it", async () => {
		show(list + text("300 420 780 300", "Invite your team") + text("1120 260 400 700", "Roles"));
		expect(await names()).toEqual([]);
	});

	it("leaves a form more room than a list, and not all of it (#2237)", async () => {
		const field = (y: number) => `<input data-r="300 ${y} 1200 60" style="opacity:1" />`;
		const form = [40, 180, 320, 450, 580].map(field).join("");
		show(form);
		expect(await names()).toEqual([]);
		show(form.replaceAll(" />", ">Row</p>").replaceAll("<input", "<p"));
		expect(await names()).toEqual(["dead-area"]);
		show([20, 90, 160].map(field).join(""));
		expect(await names()).toEqual(["dead-area"]);
	});

	it("leaves room under the last row of a list of five or more (#2278)", async () => {
		const list = (n: number, w = 1200) =>
			show(
				`<ul>${Array.from({ length: n }, (_, i) => `<li style="opacity:1" data-r="300 ${40 + i * 110} ${w} 100">${text(`300 ${60 + i * 110} ${w} 60`)}</li>`).join("")}</ul>`
			);
		list(5);
		expect(await names()).toEqual([]);
		// Too short to be a list that filled its page, and a narrow list that leaves the side of the page empty.
		list(2);
		expect(await names()).toEqual(["dead-area"]);
		list(9, 300);
		expect(await names()).toEqual(["dead-area"]);
	});

	it("two fields to write in are a form; two selects over a list are not (#2263)", async () => {
		const field = (y: number, tag: string) =>
			`<${tag} data-r="300 ${y} 1200 60" style="opacity:1"></${tag}>`;
		const page = (tag: string) =>
			show([40, 240].map((y) => field(y, tag)).join("") + text("300 440 1200 200"));
		page("textarea");
		expect(await names()).toEqual([]);
		page("select");
		expect(await names()).toEqual(["dead-area"]);
	});

	it("knows the room of a board's columns and of a pane that says what to select (#2287)", async () => {
		const column = (x: number, name: string) =>
			text(`${x} 60 300 40`, "New") +
			`<ul class="${name}" style="opacity:1" data-r="${x} 110 300 980"></ul>`;
		const board = (name: string) =>
			show([270, 590, 910, 1230].map((x) => column(x, name)).join(""));
		board("ca-kanban__list");
		expect(await names()).toEqual([]);
		board("lane");
		expect(await names()).toEqual(["dead-area"]);

		const pane = (says: string) =>
			show(
				`${text("260 0 300 1114", "Ana")}<div class="ca-md__body" data-empty="" style="opacity:1" data-r="570 0 998 1114">${says}</div>`
			);
		pane(text("900 540 320 40", "Select a conversation"));
		expect(await names()).toEqual([]);
		// A pane that says nothing is a hole.
		pane("");
		expect(await names()).toEqual(["dead-area"]);
	});

	it("sees a switch, whose native input is transparent, and reads three of them as a form (#2290)", async () => {
		const row = (y: number, control: string) =>
			text(`300 ${y} 600 40`, "Weekly digest") +
			`<input type="checkbox" ${control} data-r="1480 ${y} 44 40" style="opacity:0" />`;
		const page = (control: string) =>
			show([60, 200, 340, 480].map((y) => row(y, control)).join(""));
		page('role="switch"');
		expect(await names()).toEqual([]);
		// The boxes that select rows are not a form.
		page("");
		expect(await names()).toEqual(["dead-area"]);
	});

	it("accepts one short message in the middle, and a page still loading", async () => {
		show(text("740 480 320 60", "Page not found") + text("740 560 320 40", "Go home"));
		expect(await names()).toEqual([]);
		show(list, 'aria-busy="true"');
		expect(await names()).toEqual([]);
	});
});

describe("long-page", () => {
	it("judges an app screen and leaves a page made to be read alone", async () => {
		tall(1114 * 4);
		show(text("260 0 1308 1114"));
		expect(await names()).toEqual(["long-page"]);
		show(`<article>${text("260 0 1308 1114")}</article>`);
		expect(await names()).toEqual([]);
	});
});

describe("a run in the person's own window (#2219)", () => {
	it("keeps the scroll the router restores in the middle of it", async () => {
		show(list);
		window.scrollTo(0, 300);
		const run = detect(window, { only: ["empty-band", "label-overflow", "gutter"] });
		expect(window.scrollY).toBe(300);
		window.scrollTo(0, 900);
		await run;
		expect(window.scrollY).toBe(900);
	});
});
