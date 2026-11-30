import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "bun";
import { type Browser, chromium, type Page } from "playwright";
import { observeShifts } from "../src/lib/testing/detectors.ts";
import { slowApi } from "../src/lib/testing/release-audit.ts";
import { diffFrames, reloadStability } from "../src/lib/testing/reload-stability.ts";

// #1071 and #974 in Chromium: the slow-API mode turns a late card into a layout shift that the fast local API
// hides, and the reload check fails on a banner that arrives after the first paint and passes on a still page.

// Rows with text, so a move of 150px changes far more than 0.5% of the pixels. `overflow-anchor:none`: the
// browser would otherwise scroll to hide the shift of a page restored far down.
const ROWS = Array.from(
	{ length: 120 },
	(_, i) =>
		`<p style="margin:0;padding:8px;background:${i % 2 ? "#e8eefc" : "#fff"}">Row ${i}: the quick brown fox</p>`
).join("");
const HEAD = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>body{margin:0;font:16px sans-serif;overflow-anchor:none}#card{height:200px;background:#fbbf24}</style>`;

const PAGES: Record<string, string> = {
	"/still": `${HEAD}${ROWS}`,
	// 250ms after load a banner is inserted above everything: the whole screen moves.
	"/late-banner": `${HEAD}<div id="top"></div>${ROWS}<script>setTimeout(()=>{const b=document.createElement("div");b.style.cssText="height:150px;background:#f87171";document.getElementById("top").append(b)},250)</script>`,
	// The screen renders 150ms after load (hydration) and the card arrives with the data of /api/profile. A fast
	// local API answers before the render, so the card is born in place; a slow one answers after it and pushes
	// the list down.
	"/profile": `${HEAD}<div id="slot"></div><div id="list"></div><script>let name;const render=()=>{document.getElementById("list").innerHTML=${JSON.stringify(ROWS)};if(name)card()};const card=()=>{const c=document.createElement("div");c.id="card";c.textContent=name;document.getElementById("slot").append(c)};setTimeout(()=>{rendered=true;render()},150);let rendered=false;fetch("/api/profile").then(r=>r.json()).then(p=>{name=p.name;if(rendered)card()})</script>`,
};

let server: Server<undefined>;
let base = "";
let browser: Browser;

beforeAll(async () => {
	server = Bun.serve({
		port: 0,
		fetch: (req) => {
			const { pathname } = new URL(req.url);
			if (pathname === "/api/profile") return Response.json({ name: "Ada" });
			const html = PAGES[pathname];
			return html
				? new Response(html, { headers: { "content-type": "text/html" } })
				: new Response("no", { status: 404 });
		},
	});
	base = `http://localhost:${server.port}`;
	browser = await chromium.launch();
});
afterAll(async () => {
	await browser?.close();
	server.stop(true);
});

const open = async (path: string, slow: boolean) => {
	const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
	const page = await ctx.newPage();
	if (slow) await slowApi(page);
	await page.addInitScript(observeShifts);
	await page.goto(base + path);
	return { page, close: () => ctx.close() };
};

const shiftOf = async (page: Page) => {
	await page.waitForSelector("#card");
	await page.waitForTimeout(100);
	return page.evaluate(() => Reflect.get(window, "__caShifts").total as number);
};

describe("slow API", () => {
	it("a card that arrives late shifts the screen with the slow API, and does not without it", async () => {
		const fast = await open("/profile", false);
		const fastShift = await shiftOf(fast.page);
		await fast.close();
		const slow = await open("/profile", true);
		const slowShift = await shiftOf(slow.page);
		await slow.close();
		expect(fastShift).toBeLessThan(0.1);
		expect(slowShift).toBeGreaterThan(0.1);
	});
});

describe("reloadStability", () => {
	const run = async (path: string, scrollY: number) => {
		const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
		const page = await ctx.newPage();
		await page.goto(base + path);
		try {
			return await reloadStability(page, { scrollY });
		} finally {
			await ctx.close();
		}
	};

	it("a still page reloaded at 1500px passes", async () => {
		const r = await run("/still", 1500);
		expect(r.failures).toEqual([]);
		expect(r.frames).toBeGreaterThan(0);
	});

	it("a banner that arrives after the first paint fails on a frame and on the shift", async () => {
		const r = await run("/late-banner", 1500);
		expect(r.ok).toBe(false);
		expect(r.maxChange).toBeGreaterThan(0.005);
		expect(r.failures.join("\n")).toContain("pixels of the one before it");
		expect(r.cls).toBeGreaterThan(0.1);
	});

	it("a scroll position the page cannot reach throws", async () => {
		await expect(run("/still", 999_999)).rejects.toThrow(/cannot reach/);
	});
});

describe("diffFrames", () => {
	// Two 100x100 frames: the second paints a 10x10 square (1% of the pixels), then one 5x5 (0.25%).
	const frame = async (squares: number) => {
		const ctx = await browser.newContext();
		const page = await ctx.newPage();
		const b64 = await page.evaluate((n) => {
			const c = document.createElement("canvas");
			c.width = c.height = 100;
			const g = c.getContext("2d") as CanvasRenderingContext2D;
			g.fillStyle = "#fff";
			g.fillRect(0, 0, 100, 100);
			g.fillStyle = "#000";
			if (n >= 1) g.fillRect(0, 0, 10, 10);
			if (n >= 2) g.fillRect(50, 50, 5, 5);
			return c.toDataURL("image/png").split(",")[1];
		}, squares);
		await ctx.close();
		return b64;
	};

	it("is the share of pixels that moved against the frame before", async () => {
		const frames = [await frame(0), await frame(1), await frame(2), await frame(2)];
		const ctx = await browser.newContext();
		const page = await ctx.newPage();
		const shares = (await page.evaluate(diffFrames, { frames, tolerance: 8 })) as number[];
		await ctx.close();
		expect(shares[0]).toBeCloseTo(0.01, 5);
		expect(shares[1]).toBeCloseTo(0.0025, 5);
		expect(shares[2]).toBe(0);
	});
});
