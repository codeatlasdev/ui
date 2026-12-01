import { afterEach, describe, expect, it, vi } from "vitest";
import { createFeedbackCapture, type HtmlToImageLike } from "./capture.js";

/** A canvas of 2 px black and white stripes the size of the node: a blurred area stops being striped. */
function striped(node: HTMLElement): HTMLCanvasElement {
	const r = node.getBoundingClientRect();
	const c = document.createElement("canvas");
	c.width = Math.round(r.width);
	c.height = Math.round(r.height);
	const g = c.getContext("2d") as CanvasRenderingContext2D;
	for (let x = 0; x < c.width; x += 2) {
		g.fillStyle = (x / 2) % 2 ? "#fff" : "#000";
		g.fillRect(x, 0, 2, c.height);
	}
	return c;
}

type Seen = { filter?: (n: Node) => boolean; html: string; head: string };
function engine(seen: Seen[] = []): () => Promise<HtmlToImageLike> {
	return async () => ({
		async toCanvas(node, options) {
			seen.push({
				filter: options?.filter,
				html: document.body.innerHTML,
				head: document.head.innerHTML,
			});
			return striped(node);
		},
	});
}

async function pixels(blob: Blob) {
	const bmp = await createImageBitmap(blob);
	const c = document.createElement("canvas");
	c.width = bmp.width;
	c.height = bmp.height;
	const g = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
	g.drawImage(bmp, 0, 0);
	/** Luma of every pixel of a row across [x, x + w) at y. */
	return (x: number, y: number, w: number) => {
		const d = g.getImageData(x, y, w, 1).data;
		return Array.from({ length: w }, (_, i) => d[i * 4]);
	};
}
/** True when neighbouring 2 px stripes still differ: the picture was not touched there. */
const striping = (row: number[]) => Math.max(...row) - Math.min(...row) > 200;

const stage = (html: string) => {
	const host = document.createElement("div");
	host.innerHTML = html;
	document.body.append(host);
	return host;
};
afterEach(() => {
	document.body.innerHTML = "";
	vi.restoreAllMocks();
});

describe("screenshot masking", () => {
	it("pixelates a password field and leaves the rest of the picture as drawn", async () => {
		stage(
			`<div style="padding:10px"><input id="pw" type="password" value="hunter2" style="display:block;width:200px;height:30px;margin-bottom:20px"><p id="plain" style="margin:0;height:30px">Hello</p></div>`
		);
		const shot = await createFeedbackCapture({ htmlToImage: engine() }).screenshot();
		expect(shot).toBeInstanceOf(Blob);
		expect(shot?.type).toBe("image/png");
		const row = await pixels(shot as Blob);
		const pw = (document.getElementById("pw") as HTMLElement).getBoundingClientRect();
		const plain = (document.getElementById("plain") as HTMLElement).getBoundingClientRect();
		const bodyTop = document.body.getBoundingClientRect().top;
		expect(striping(row(Math.round(pw.left + 4), Math.round(pw.top - bodyTop + 10), 40))).toBe(
			false
		);
		expect(striping(row(Math.round(plain.left), Math.round(plain.top - bodyTop + 10), 40))).toBe(
			true
		);
	});

	it("pixelates an element with data-ca-mask, whatever it is", async () => {
		stage(`<div id="m" data-ca-mask style="width:160px;height:40px;margin:10px">Maria Silva</div>`);
		const shot = await createFeedbackCapture({ htmlToImage: engine() }).screenshot();
		const row = await pixels(shot as Blob);
		const r = (document.getElementById("m") as HTMLElement).getBoundingClientRect();
		const top = document.body.getBoundingClientRect().top;
		expect(striping(row(Math.round(r.left + 4), Math.round(r.top - top + 10), 40))).toBe(false);
	});

	it("pixelates a text field and an e-mail in page text, not ordinary text", async () => {
		stage(
			`<div style="padding:10px"><input id="t" type="text" value="Ana" style="display:block;width:160px;height:30px"><p id="mail" style="margin:20px 0;height:24px;width:300px">ana@exemplo.com</p><p id="ok" style="margin:0;height:24px;width:300px">Pedido 4521 enviado</p></div>`
		);
		const shot = await createFeedbackCapture({ htmlToImage: engine() }).screenshot();
		const row = await pixels(shot as Blob);
		const top = document.body.getBoundingClientRect().top;
		const at = (id: string) => {
			const r = (document.getElementById(id) as HTMLElement).getBoundingClientRect();
			return row(Math.round(r.left + 2), Math.round(r.top - top + 8), 24);
		};
		expect(striping(at("t"))).toBe(false);
		expect(striping(at("mail"))).toBe(false);
		expect(striping(at("ok"))).toBe(true);
	});

	it("maskSelector adds to the built-in set", async () => {
		stage(`<div id="s" class="secret" style="width:120px;height:30px;margin:10px">x</div>`);
		const shot = await createFeedbackCapture({
			htmlToImage: engine(),
			maskSelector: ".secret",
		}).screenshot();
		const row = await pixels(shot as Blob);
		const r = (document.getElementById("s") as HTMLElement).getBoundingClientRect();
		const top = document.body.getBoundingClientRect().top;
		expect(striping(row(Math.round(r.left + 2), Math.round(r.top - top + 8), 24))).toBe(false);
	});

	it("does not change the live page while it captures", async () => {
		stage(`<input type="password" value="x"><p data-ca-mask>Maria</p><p>ana@exemplo.com</p>`);
		const before = { html: document.body.innerHTML, head: document.head.innerHTML };
		const seen: Seen[] = [];
		await createFeedbackCapture({ htmlToImage: engine(seen) }).screenshot();
		expect(seen).toHaveLength(1);
		expect(seen[0].html).toBe(before.html);
		expect(seen[0].head).toBe(before.head);
		expect(document.body.innerHTML).toBe(before.html);
		expect(document.head.innerHTML).toBe(before.head);
	});
});

describe("screenshot exclusion", () => {
	it("hands the engine a filter that leaves out the panel and everything in it", async () => {
		stage(
			`<div id="panel" data-ca-feedback-exclude><button id="inside">Send</button></div><p id="page">Page</p>`
		);
		const seen: Seen[] = [];
		await createFeedbackCapture({ htmlToImage: engine(seen) }).screenshot();
		const filter = seen[0].filter as (n: Node) => boolean;
		expect(filter(document.getElementById("panel") as Node)).toBe(false);
		expect(filter(document.getElementById("inside") as Node)).toBe(false);
		expect(filter(document.getElementById("page") as Node)).toBe(true);
		expect(filter(document.createTextNode("text"))).toBe(true);
	});

	it("exclude is the selector of what to leave out", async () => {
		stage(`<div id="mine" class="my-ui"></div><div id="other"></div>`);
		const seen: Seen[] = [];
		await createFeedbackCapture({ htmlToImage: engine(seen), exclude: ".my-ui" }).screenshot();
		const filter = seen[0].filter as (n: Node) => boolean;
		expect(filter(document.getElementById("mine") as Node)).toBe(false);
		expect(filter(document.getElementById("other") as Node)).toBe(true);
	});

	it("an excluded element is not pixelated or measured either", async () => {
		stage(
			`<div data-ca-feedback-exclude><input type="password" id="x" style="width:100px;height:20px"></div>`
		);
		const shot = await createFeedbackCapture({ htmlToImage: engine() }).screenshot();
		const row = await pixels(shot as Blob);
		const r = (document.getElementById("x") as HTMLElement).getBoundingClientRect();
		const top = document.body.getBoundingClientRect().top;
		// The engine would not have drawn it; the capture must not paint over what is there.
		expect(striping(row(Math.round(r.left + 2), Math.round(r.top - top + 5), 24))).toBe(true);
	});
});

describe("screenshot without the engine", () => {
	it("returns null with no error when html-to-image is not installed", async () => {
		const error = vi.spyOn(console, "error");
		const shot = await createFeedbackCapture().screenshot();
		expect(shot).toBeNull();
		expect(error).not.toHaveBeenCalled();
	});

	it("returns null when the engine throws", async () => {
		const shot = await createFeedbackCapture({
			htmlToImage: async () => ({
				toCanvas: async () => {
					throw new Error("tainted canvas");
				},
			}),
		}).screenshot();
		expect(shot).toBeNull();
	});

	it("returns null when the import is refused", async () => {
		const shot = await createFeedbackCapture({
			htmlToImage: async () => {
				throw new Error("Cannot find package");
			},
		}).screenshot();
		expect(shot).toBeNull();
	});
});
