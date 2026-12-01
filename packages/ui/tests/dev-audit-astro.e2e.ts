import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "astro";
import { type Browser, chromium } from "playwright";

// #1584 in an Astro site: `caUI(theme)` serves the overlay in `astro dev` (the same client and endpoint as
// `caThemePlugin`), `caUI(theme, { audit: false })` serves nothing, and `astro build` has no byte of it.

const PKG = join(import.meta.dir, "..");
const ASTRO_ENTRY = join(PKG, "src/lib/astro.ts");
const MARKERS = ["__caAudit", "ca-x-audit", "/__ca/audit", "virtual:codeatlas-ui/audit"];
const page = (h1: string) => `<html lang="en">
	<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>t</title></head>
	<body><main><h1>${h1}</h1><p>Text.</p></main></body>
</html>
`;

let root = "";
let browser: Browser;
const stops: (() => Promise<void>)[] = [];
const stopAll = async () => {
	while (stops.length) await (stops.pop() as () => Promise<void>)();
};

const config = (audit: boolean) => `import { defineConfig } from "astro/config";
import { caUI } from ${JSON.stringify(ASTRO_ENTRY)};
export default defineConfig({ integrations: [caUI({}, { audit: ${audit} })], devToolbar: { enabled: false } });
`;

/** `astro dev` in its own process: Astro keeps its config and module runner per process, so a second server in this one fails. */
async function start(audit: boolean): Promise<string> {
	await stopAll();
	writeFileSync(join(root, "astro.config.mjs"), config(audit));
	const probe = Bun.serve({ port: 0, fetch: () => new Response() });
	const port = probe.port;
	await probe.stop(true);
	const proc = Bun.spawn(
		[
			join(PKG, "node_modules/.bin/astro"),
			"dev",
			"--host",
			"127.0.0.1",
			"--port",
			String(port),
			"--ignore-lock",
		],
		{ cwd: root, stdout: "ignore", stderr: "ignore" }
	);
	stops.push(async () => {
		proc.kill();
		await proc.exited;
	});
	const url = `http://127.0.0.1:${port}`;
	for (let i = 0; i < 300; i++) {
		if (
			await fetch(`${url}/`).then(
				(r) => r.ok,
				() => false
			)
		)
			return url;
		await Bun.sleep(100);
	}
	throw new Error("astro dev did not start");
}

beforeAll(async () => {
	root = mkdtempSync(join(PKG, ".dev-audit-astro-"));
	mkdirSync(join(root, "src/pages"), { recursive: true });
	writeFileSync(join(root, "src/pages/index.astro"), page("user-profile-card"));
	writeFileSync(join(root, "src/pages/fixed.astro"), page("User profile"));
	browser = await chromium.launch();
}, 60_000);

afterAll(async () => {
	await browser?.close();
	await stopAll();
	if (root) rmSync(root, { recursive: true, force: true });
});

describe("dev audit overlay in an Astro site (#1584)", () => {
	it("astro dev: the planted route reports the finding, the fixed one has none", async () => {
		const url = await start(true);
		const pg = await browser.newPage({ viewport: { width: 1280, height: 800 } });
		const read = async (route: string) => {
			for (let i = 0; i < 200; i++) {
				const r = await fetch(`${url}/__ca/audit?route=${encodeURIComponent(route)}`);
				if (r.status === 200) return (await r.json()) as { findings: { rule: string }[] };
				await Bun.sleep(100);
			}
			throw new Error(`no report for ${route}`);
		};
		await pg.goto(`${url}/`);
		expect((await read("/")).findings.map((f) => f.rule)).toEqual(["raw-text"]);
		await pg.goto(`${url}/fixed`);
		expect((await read("/fixed")).findings).toEqual([]);
		await pg.close();
	}, 120_000);

	it("audit: false serves nothing", async () => {
		const url = await start(false);
		const pg = await browser.newPage();
		await pg.goto(`${url}/`);
		await pg.waitForTimeout(1500);
		expect(await pg.evaluate(() => "__caAudit" in window)).toBe(false);
		expect(await pg.evaluate(() => document.querySelector("ca-x-audit"))).toBeNull();
		expect(await pg.content()).not.toContain("virtual:codeatlas-ui/audit");
		await pg.close();
	}, 60_000);

	it("astro build has no byte of the overlay", async () => {
		await stopAll();
		writeFileSync(join(root, "astro.config.mjs"), config(true));
		await build({ root, logLevel: "silent" });
		const out = join(root, "dist");
		const files = (readdirSync(out, { recursive: true }) as string[]).filter((f) =>
			/\.(html|js|css)$/.test(f)
		);
		expect(files.length).toBeGreaterThanOrEqual(2);
		for (const f of files) {
			const text = readFileSync(join(out, f), "utf8");
			for (const m of MARKERS) expect(`${f}: ${text.includes(m)}`).toBe(`${f}: false`);
		}
	}, 120_000);
});
