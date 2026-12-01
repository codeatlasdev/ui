import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { type Browser, chromium, type Page } from "playwright";
import { cls, focus, observeTheme, themeFlash } from "../src/lib/testing/audit-detectors.ts";
import { defineAudit } from "../src/lib/testing/define-audit.ts";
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
	// The theme changes 300ms after the first paint: a flash of the other theme.
	"/theme-flash": `${HEAD}<style>html{background:#121218}</style><p>Hello</p><script>setTimeout(()=>{document.documentElement.style.background="#ffffff"},300)</script>`,
	"/theme-stable": `${HEAD}<style>html{background:#121218}</style><p>Hello</p>`,
	// A skip link parked off screen until focused, then a button with a visible ring.
	"/focus-ok": `${HEAD}<style>.skip{position:absolute;left:-9999px}.skip:focus{left:8px}button:focus-visible{outline:2px solid #2563eb}</style><a class="skip" href="#main">Skip to content</a><main id="main"><button>One</button><button>Two</button></main>`,
	"/focus-bad": `${HEAD}<style>button{outline:none}.gone{position:absolute;left:-9999px}</style><a class="skip" href="#main">Skip to content</a><main id="main"><button>One</button><button class="gone">Hidden</button></main>`,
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
		// A context, a navigation and a reload: 12.9 s on a loaded machine, past bun's 5 s default (#1562).
	}, 30_000);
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

describe("calibrated detectors in Chromium", () => {
	const detect = async (path: string, fn: (page: Page) => Promise<{ rule: string }[]>) => {
		const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
		const page = await ctx.newPage();
		await page.addInitScript(observeTheme);
		await page.goto(base + path);
		await page.waitForTimeout(700);
		try {
			return (await fn(page)).map((f) => f.rule);
		} finally {
			await ctx.close();
		}
	};

	it("theme flash: a background that changes after the first paint is found, a stable one is not", async () => {
		expect(await detect("/theme-flash", themeFlash)).toEqual(["theme-flash"]);
		expect(await detect("/theme-stable", themeFlash)).toEqual([]);
	});

	it("focus: the parked skip link is ignored; a ring-less button and an off-screen stop are found", async () => {
		const ok = async (page: Page) => {
			await page.keyboard.press("Tab"); // the Tab order must start from the top of the page
			return focus(page);
		};
		expect(await detect("/focus-ok", ok)).toEqual([]);
		expect((await detect("/focus-bad", focus)).sort()).toEqual([
			"focus-indicator",
			"focus-offscreen",
		]);
	});
});

describe("defineAudit in Chromium", () => {
	let dir: string;
	beforeAll(() => {
		dir = mkdtempSync(join(tmpdir(), "audit-e2e-"));
	});
	afterAll(() => rmSync(dir, { recursive: true, force: true }));

	// The acceptance run of #1071: a scene whose card arrives late fails on layout shift with the slow API, and passes without it.
	const run = async (env: Record<string, string>, scenes: string[]) => {
		const audit = defineAudit<Page>({
			scenes: scenes.map((name) => ({
				name,
				path: `/${name}`,
				ready: async (page) => {
					await page.waitForSelector("#card");
					await page.waitForTimeout(100);
				},
			})),
			projects: [
				{
					name: "phone-390-light",
					viewport: { width: 390, height: 844 },
					colorScheme: "light",
					touch: true,
				},
			],
			detectors: { cls: ({ page }) => cls(page) },
			outDir: join(dir, JSON.stringify(env) + scenes.join()),
			env: { BASE_URL: base, ...env },
		});
		const { expected } = await audit.prepare();
		for (const v of expected) {
			const ctx = await browser.newContext({
				baseURL: base,
				viewport: { width: 390, height: 844 },
			});
			await audit.visit(await ctx.newPage(), v.scene, v.project);
			await ctx.close();
		}
		return audit.finish();
	};

	it("the late card fails with AUDIT_SLOW_API=1 and passes without it", async () => {
		const fast = await run({}, ["profile"]);
		expect(fast.failures).toEqual([]);
		const slow = await run({ AUDIT_SLOW_API: "1" }, ["profile"]);
		expect(slow.ok).toBe(false);
		expect(slow.failures.join("\n")).toContain("serious cls/cls on phone-390-light / profile");
	});
});
