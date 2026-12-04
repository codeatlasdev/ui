import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { kitApp, PKG, SRC } from "./kit-app";

// #1584 in a SvelteKit app, where there is no index.html to inject into: the overlay comes in through the
// client entry. The defect is planted in a `.svelte` route, so the finding also carries `file:line` from the
// element's `__svelte_meta`. The same app built for production has no byte of the overlay.

const MARKERS = ["__caAudit", "ca-x-audit", "/__ca/audit", "virtual:codeatlas-ui/audit"];

const app = kitApp(".dev-audit-kit-", "audit-fixture");

beforeAll(
	() =>
		app.start({
			viteConfig: `import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import { caThemePlugin } from ${JSON.stringify(join(SRC, "vite-plugin.ts"))};
export default defineConfig({
	plugins: [sveltekit({ adapter: { name: "fixture", adapt() {} } }), caThemePlugin()],
	server: { fs: { allow: [${JSON.stringify(join(PKG, "../.."))}] } },
});
`,
			files: {
				"src/routes/+layout.svelte": `<script>let { children } = $props();</script>
<style>:global(body){margin:0;padding:24px;font:16px/1.5 system-ui;color:#111;background:#fff}</style>
<main>{@render children()}</main>
`,
				"src/routes/+page.svelte": `<h1>user-profile-card</h1>\n<p>Text.</p>\n`,
				"src/routes/fixed/+page.svelte": `<h1>User profile</h1>\n<p>Text.</p>\n`,
			},
		}),
	120_000
);

afterAll(() => app.stop());

async function poll<T>(read: () => Promise<T | undefined>, what: string): Promise<T> {
	for (let i = 0; i < 200; i++) {
		const v = await read();
		if (v !== undefined) return v;
		await Bun.sleep(100);
	}
	throw new Error(`timed out waiting for ${what}`);
}
const report = async (route: string) => {
	const r = await fetch(`${app.url}/__ca/audit?route=${encodeURIComponent(route)}`);
	return r.status === 200
		? ((await r.json()) as { findings: Record<string, unknown>[] })
		: undefined;
};

describe("dev audit overlay in a SvelteKit app (#1584)", () => {
	it("the planted route reports the finding with file:line; the fixed route has none", async () => {
		const pg = await app.browser.newPage({ viewport: { width: 1280, height: 800 } });
		await pg.goto(`${app.url}/`);
		const bad = await poll(() => report("/"), "the report of /");
		expect(bad.findings.map((f) => f.rule)).toEqual(["raw-text"]);
		expect(bad.findings[0]?.source).toMatchObject({
			file: expect.stringMatching(/routes\/\+page\.svelte$/),
			line: 1,
		});
		// The page API, the pill and the panel are there.
		const audited = () =>
			(window as unknown as { __caAudit?: { findings(): unknown[] } }).__caAudit?.findings().length;
		expect(await pg.evaluate(audited)).toBe(1);
		await pg.goto(`${app.url}/fixed`);
		const ok = await poll(() => report("/fixed"), "the report of /fixed");
		expect(ok.findings).toEqual([]);
		await pg.close();
	}, 90_000);

	it("a production build of the app has no byte of the overlay", async () => {
		// Its own process: Kit keeps per-process state (`.svelte-kit/generated`) that the dev server above owns.
		const vite = join(PKG, "node_modules/.bin/vite");
		const p = Bun.spawn([vite, "build"], { cwd: app.root, stdout: "pipe", stderr: "pipe" });
		const [out_, err] = await Promise.all([
			new Response(p.stdout).text(),
			new Response(p.stderr).text(),
		]);
		if ((await p.exited) !== 0) throw new Error(`vite build failed:\n${out_}\n${err}`);
		const out = join(app.root, ".svelte-kit/output");
		const files = (readdirSync(out, { recursive: true }) as string[]).filter((f) =>
			/\.(html|js|css|json)$/.test(f)
		);
		expect(files.length).toBeGreaterThan(5);
		for (const f of files) {
			const text = readFileSync(join(out, f), "utf8");
			for (const m of MARKERS) expect(`${f}: ${text.includes(m)}`).toBe(`${f}: false`);
		}
	}, 120_000);
});
