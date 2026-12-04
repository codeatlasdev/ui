import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Browser, chromium } from "playwright";
import { build, createServer, type ViteDevServer } from "vite";
import { caThemePlugin } from "../src/lib/vite-plugin.ts";

// #1584: in `vite dev` the plugin serves the audit overlay and the findings of each route at `/__ca/audit`, so an
// agent reads them without a browser; a production build has none of its bytes; `{ audit: false }` serves nothing.
// A plain Vite app with two pages: `/` has a planted defect (a heading that is an internal identifier, the
// `raw-text` detector), `/fixed.html` is the same page fixed.

const PKG = join(import.meta.dir, "..");
const page = (h1: string) =>
	`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title><style>body{margin:0;padding:24px;font:16px/1.5 system-ui;color:#111;background:#fff}</style></head><body><main><h1>${h1}</h1><p>Some text for a person to read.</p></main><script type="module" src="/main.js"></script></body></html>`;
/** What only the overlay's code and its endpoint contain. */
const MARKERS = ["__caAudit", "ca-x-audit", "/__ca/audit", "virtual:codeatlas-ui/audit"];

let root = "";
let browser: Browser;
const servers: ViteDevServer[] = [];

async function dev(audit: boolean): Promise<string> {
	const server = await createServer({
		root,
		configFile: false,
		logLevel: "silent",
		plugins: [caThemePlugin({}, { audit })],
		server: { port: 0, host: "127.0.0.1" },
	});
	await server.listen();
	servers.push(server);
	const addr = server.httpServer?.address();
	return `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
}

async function poll<T>(read: () => Promise<T | undefined>, what: string): Promise<T> {
	for (let i = 0; i < 100; i++) {
		const v = await read();
		if (v !== undefined) return v;
		await Bun.sleep(100);
	}
	throw new Error(`timed out waiting for ${what}`);
}

const report = async (url: string, route: string) => {
	const r = await fetch(`${url}/__ca/audit?route=${encodeURIComponent(route)}`);
	return r.status === 200
		? ((await r.json()) as { findings: Record<string, unknown>[] })
		: undefined;
};

beforeAll(async () => {
	root = mkdtempSync(join(PKG, ".dev-audit-fixture-"));
	mkdirSync(join(root, "src"), { recursive: true });
	writeFileSync(join(root, "index.html"), page("user-profile-card"));
	writeFileSync(join(root, "fixed.html"), page("User profile"));
	writeFileSync(join(root, "main.js"), `document.title = "fixture";`);
	browser = await chromium.launch();
}, 60_000);

afterAll(async () => {
	await browser?.close();
	for (const s of servers) await s.close();
	if (root) rmSync(root, { recursive: true, force: true });
});

describe("dev audit overlay (#1584)", () => {
	it("a route with a planted defect: GET /__ca/audit returns the finding; the fixed route has none", async () => {
		const url = await dev(true);
		const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
		const pg = await ctx.newPage();
		await pg.goto(`${url}/`);
		const bad = await poll(() => report(url, "/"), "the report of /");
		expect(bad.findings.map((f) => f.rule)).toEqual(["raw-text"]);
		expect(bad.findings[0]).toMatchObject({
			severity: "error",
			measured: expect.stringContaining("user-profile-card"),
			fix: expect.any(String),
		});
		expect(String(bad.findings[0]?.fix).length).toBeGreaterThan(10);

		await pg.goto(`${url}/fixed.html`);
		const ok = await poll(() => report(url, "/fixed.html"), "the report of /fixed.html");
		expect(ok.findings).toEqual([]);

		// The latest of every route, in one GET.
		const all = (await (await fetch(`${url}/__ca/audit`)).json()) as {
			routes: Record<string, { findings: unknown[] }>;
		};
		expect(Object.keys(all.routes).sort()).toEqual(["/", "/fixed.html"]);
		expect(all.routes["/"]?.findings).toHaveLength(1);
		await ctx.close();
	}, 60_000);

	it("rejects what is not a report", async () => {
		const url = await dev(true);
		const post = (body: string, type = "application/json") =>
			fetch(`${url}/__ca/audit`, { method: "POST", headers: { "content-type": type }, body });
		expect((await post(`{"route":"/x","findings":[]}`, "text/plain")).status).toBe(415);
		expect((await post(`{"route":1}`)).status).toBe(400);
		expect((await post(`not json`)).status).toBe(400);
		expect((await post(`{"route":"/x","findings":[]}`)).status).toBe(204);
		expect((await report(url, "/x"))?.findings).toEqual([]);
	});

	it("`audit: false` injects and serves nothing", async () => {
		const url = await dev(false);
		const html = await (await fetch(`${url}/`)).text();
		for (const m of MARKERS) expect(html).not.toContain(m);
		expect(html).not.toContain("/@id/");
		// The endpoint does not exist: Vite's own fallback answers, never JSON.
		expect((await fetch(`${url}/__ca/audit`)).headers.get("content-type")).not.toContain("json");
		const pg = await browser.newPage();
		await pg.goto(`${url}/`);
		await pg.waitForTimeout(1500);
		expect(await pg.evaluate(() => "__caAudit" in window)).toBe(false);
		expect(await pg.evaluate(() => document.querySelector("ca-x-audit"))).toBeNull();
		await pg.close();
	}, 30_000);

	it("a production build has no byte of the overlay", async () => {
		// The control: in dev the same page has the overlay, so the grep below is not vacuous.
		const url = await dev(true);
		const pg = await browser.newPage();
		await pg.goto(`${url}/`);
		await pg.waitForFunction(() => "__caAudit" in window);
		await pg.close();

		const outDir = join(root, "dist");
		await build({
			root,
			configFile: false,
			logLevel: "silent",
			plugins: [caThemePlugin({}, { audit: true })],
			build: {
				outDir,
				emptyOutDir: true,
				rollupOptions: { input: [join(root, "index.html"), join(root, "fixed.html")] },
			},
		});
		const files = (readdirSync(outDir, { recursive: true }) as string[]).filter((f) =>
			/\.(html|js|css|map)$/.test(f)
		);
		expect(files.length).toBeGreaterThanOrEqual(3);
		for (const f of files) {
			const text = readFileSync(join(outDir, f), "utf8");
			for (const m of MARKERS) expect(`${f}: ${text.includes(m)}`).toBe(`${f}: false`);
		}
	}, 60_000);
});
