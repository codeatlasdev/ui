import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import type { Server } from "bun";
import { type Browser, chromium } from "playwright";
import { build } from "vite";

// #746: a decorative scene held until the content answers must not move first contentful paint.
// Three arms on one fixture, loaded in turns (so drift hits all of them): `none` (no scene), `held`
// (`SceneHost hold` until the data has loaded) and `eager` (the same host without `hold`, shown for
// contrast). The only text of the page arrives with the data, so its paint is FCP; the scene chunk is a few
// hundred KB with real work on evaluation. 4x CPU, a 10 Mbit link and an API that answers in 800 ms.
const FIXTURE = join(import.meta.dir, "fixtures/scene-fcp");
const RUNS = 11;
const LIMIT = 1.05;
const SLOW = {
	latency: 40,
	downloadThroughput: (10 * 1024 * 1024) / 8,
	uploadThroughput: (2 * 1024 * 1024) / 8,
};
const DATA = JSON.stringify(Array.from({ length: 400 }, (_, i) => `Order ${i} ${"•".repeat(60)}`));

let browser: Browser;
let out = "";
let server: Server<unknown>;
let base = "";

beforeAll(async () => {
	out = mkdtempSync(join(tmpdir(), "ca-scene-fcp-"));
	await build({
		root: FIXTURE,
		logLevel: "silent",
		plugins: [svelte()],
		build: {
			outDir: out,
			emptyOutDir: true,
			minify: true,
			rollupOptions: { input: join(FIXTURE, "main.ts") },
		},
	});
	const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><div id="app"></div><script type="module" src="/assets/${readdirSync(join(out, "assets")).find((f) => f.startsWith("main-") && f.endsWith(".js"))}"></script>`;
	server = Bun.serve({
		port: 0,
		fetch: async (req) => {
			const { pathname } = new URL(req.url);
			if (pathname === "/data") {
				await Bun.sleep(800);
				return new Response(DATA, { headers: { "content-type": "application/json" } });
			}
			if (pathname.startsWith("/assets/")) {
				const file = join(out, pathname);
				return new Response(readFileSync(file), {
					headers: { "content-type": "text/javascript" },
				});
			}
			return new Response(html, { headers: { "content-type": "text/html" } });
		},
	});
	base = `http://localhost:${server.port}`;
	browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
	await browser?.close();
	server?.stop(true);
	rmSync(out, { recursive: true, force: true });
});

async function fcp(mode: string): Promise<number> {
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	const page = await context.newPage();
	const cdp = await context.newCDPSession(page);
	await cdp.send("Network.enable");
	await cdp.send("Network.emulateNetworkConditions", { offline: false, ...SLOW });
	await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
	await page.goto(`${base}/?mode=${mode}`, { waitUntil: "load" });
	await page.waitForFunction(
		() => performance.getEntriesByName("first-contentful-paint").length > 0,
		undefined,
		{ timeout: 30_000 }
	);
	if (mode !== "none") {
		await page.waitForSelector("canvas", { timeout: 30_000 });
		const chunk = await page.evaluate(
			() =>
				performance
					.getEntriesByType("resource")
					.find((r) => r.name.includes("Scene") || r.name.includes("heavy"))?.startTime ?? -1
		);
		if (process.env.DEBUG_FCP)
			console.log(
				mode,
				"chunk requested at",
				Math.round(chunk),
				"burn",
				JSON.stringify(
					await page.evaluate(() => (globalThis as { __burn?: number[] }).__burn?.map(Math.round))
				)
			);
	}
	const value = await page.evaluate(
		() => performance.getEntriesByName("first-contentful-paint")[0].startTime
	);
	await context.close();
	return value;
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

describe("SceneHost and first contentful paint (#746)", () => {
	it(`held is within ${(LIMIT - 1) * 100}% of no scene over ${RUNS} loads`, async () => {
		const times: Record<string, number[]> = { none: [], held: [], eager: [] };
		await fcp("none");
		for (let i = 0; i < RUNS; i++)
			for (const mode of Object.keys(times)) times[mode].push(await fcp(mode));
		const m = Object.fromEntries(Object.entries(times).map(([k, v]) => [k, median(v)]));
		console.log(
			`FCP median of ${RUNS} (ms): none ${m.none.toFixed(0)}, held ${m.held.toFixed(0)} (${((m.held / m.none - 1) * 100).toFixed(1)}%), eager ${m.eager.toFixed(0)} (${((m.eager / m.none - 1) * 100).toFixed(1)}%)`
		);
		// The fixture is only a proof if it can fail: the same host without `hold` must cost more than the limit.
		expect(m.eager).toBeGreaterThan(m.none * LIMIT);
		expect(m.held).toBeLessThanOrEqual(m.none * LIMIT);
	}, 300_000);
});
