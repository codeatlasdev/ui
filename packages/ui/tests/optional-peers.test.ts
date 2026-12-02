import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { peerChecker } from "../src/cli/optional-peers.ts";
import { optionalPeerResolver } from "../src/lib/optional-peer-resolver.ts";
import { installCommand, OPTIONAL_PEERS, peerOf } from "../src/lib/optional-peers.ts";
import { cleanTmp, tmpDir } from "./tmp";

// #1621: an entry point that imports an optional peer is one table, read by the Vite plugin, `doctor` and `check`.

afterAll(cleanTmp);

const pkg = JSON.parse(readFileSync(join(import.meta.dir, "../package.json"), "utf8")) as {
	peerDependenciesMeta: Record<string, { optional?: boolean }>;
	peerDependencies: Record<string, string>;
	exports: Record<string, unknown>;
};
const agents = readFileSync(join(import.meta.dir, "../../../AGENTS.md"), "utf8");

describe("the table of entry points and their peers", () => {
	it("says what the AGENTS.md table says, row for row", () => {
		const section = agents.slice(agents.indexOf("### Subpaths with an optional peer"));
		const rows = [...section.matchAll(/^\| `(@codeatlasdev\/ui\/[a-z/]+)` \| `([^`]+)`/gm)].map(
			(m) => [m[1], m[2]]
		);
		// Only the rows that name one package the entry imports: "none" and "optional ..." (a loader) are not rows here.
		expect(rows.length).toBe(OPTIONAL_PEERS.length);
		for (const [entry, peer] of rows) expect(peerOf(entry)?.peer).toBe(peer);
		for (const p of OPTIONAL_PEERS) expect(rows).toContainEqual([p.entry, p.peer]);
	});

	it("lists only entries package.json exports and peers it declares optional", () => {
		for (const p of OPTIONAL_PEERS) {
			expect(pkg.exports[p.entry.replace("@codeatlasdev/ui", ".")]).toBeDefined();
			expect(pkg.peerDependenciesMeta[p.peer]?.optional).toBe(true);
			expect(pkg.peerDependencies[p.peer]).toBeDefined();
		}
	});

	it("matches the exact entry: testing/detectors has no peer", () => {
		expect(peerOf("@codeatlasdev/ui/charts")?.peer).toBe("echarts");
		expect(peerOf("@codeatlasdev/ui/testing")?.peer).toBe("axe-core");
		expect(peerOf("@codeatlasdev/ui/testing/detectors")).toBeUndefined();
		expect(peerOf("@codeatlasdev/ui")).toBeUndefined();
	});
});

describe("peerChecker", () => {
	const project = (files: Record<string, string>) => {
		const dir = tmpDir("ca-peers-");
		for (const [p, c] of Object.entries(files)) {
			mkdirSync(dirname(join(dir, p)), { recursive: true });
			writeFileSync(join(dir, p), c);
		}
		return dir;
	};

	it("counts a peer listed in package.json, installed in node_modules, or hoisted above the project", () => {
		const dir = project({
			"package.json": JSON.stringify({ dependencies: { shiki: "^4" } }),
			"node_modules/echarts/package.json": "{}",
			"app/package.json": "{}",
			"app/node_modules/axe-core/package.json": "{}",
		});
		const has = peerChecker(dir);
		expect(has("shiki")).toBe(true);
		expect(has("echarts")).toBe(true);
		expect(has("@tanstack/svelte-table")).toBe(false);
		const nested = peerChecker(join(dir, "app"));
		expect(nested("axe-core")).toBe(true);
		expect(nested("echarts")).toBe(true); // hoisted: found in a node_modules above
	});

	it("cannot judge a directory with no package.json or one that does not parse: nothing is reported", () => {
		expect(peerChecker(project({ "a.txt": "x" }))("echarts")).toBe(true);
		expect(peerChecker(project({ "package.json": "{" }))("echarts")).toBe(true);
	});
});

describe("the Vite resolver of the peers", () => {
	/** A plugin context whose `resolve` answers from a table; `error` throws as Rollup's does. */
	const context = (resolved: Record<string, string | null>) => {
		const asked: string[] = [];
		return {
			asked,
			ctx: {
				resolve: async (source: string, from?: string) => {
					asked.push(`${source} from ${from}`);
					const id = resolved[`${source} from ${from}`] ?? resolved[source] ?? null;
					return id === null ? null : { id, external: false };
				},
				error: (message: string) => {
					throw new Error(message);
				},
			},
		};
	};
	const run = (ctx: object, source: string, importer: string | undefined) =>
		optionalPeerResolver().call(ctx as never, source, importer, {} as never);
	const STUB = "\0__vite-optional-peer-dep:echarts:@codeatlasdev/ui";

	it("stops the build with the peer and the install command when Vite resolves it to its placeholder", async () => {
		const { ctx } = context({ echarts: STUB });
		const e = await run(ctx, "@codeatlasdev/ui/charts", "/app/src/routes/+page.svelte").catch(
			(x: Error) => x
		);
		expect(e).toBeInstanceOf(Error);
		const m = (e as Error).message;
		expect(m).toContain("`@codeatlasdev/ui/charts`");
		expect(m).toContain("needs the optional peer `echarts`");
		expect(m).toContain(installCommand("echarts"));
		expect(m).toContain("/app/src/routes/+page.svelte");
		expect(m).not.toContain("MISSING_EXPORT");
	});

	it("also stops when the peer is not found at all", async () => {
		const { ctx } = context({});
		await expect(run(ctx, "@codeatlasdev/ui/table", "/app/a.svelte")).rejects.toThrow(
			"bun add @tanstack/svelte-table"
		);
	});

	it("lets the build go on when the app resolves the peer", async () => {
		const { ctx } = context({ echarts: "/app/node_modules/echarts/index.js" });
		expect(await run(ctx, "@codeatlasdev/ui/charts", "/app/a.svelte")).toBeNull();
	});

	it("lets it go on when only the entry's own package has the peer (a workspace app)", async () => {
		const { ctx } = context({
			"echarts from /app/a.svelte": STUB,
			"@codeatlasdev/ui/charts": "/repo/packages/ui/dist/charts/index.js",
			"echarts from /repo/packages/ui/dist/charts/index.js":
				"/repo/packages/ui/node_modules/echarts/index.js",
		});
		expect(await run(ctx, "@codeatlasdev/ui/charts", "/app/a.svelte")).toBeNull();
	});

	it("looks at nothing else: other imports, an entry with no peer, a file with no importer", async () => {
		const { ctx, asked } = context({});
		expect(await run(ctx, "@codeatlasdev/ui", "/app/a.svelte")).toBeNull();
		expect(await run(ctx, "@codeatlasdev/ui/testing/detectors", "/app/a.svelte")).toBeNull();
		expect(await run(ctx, "echarts", "/app/a.svelte")).toBeNull();
		expect(await run(ctx, "@codeatlasdev/ui/charts", undefined)).toBeNull();
		expect(asked).toEqual([]);
	});

	it("asks once per entry after the peer was found", async () => {
		const { ctx, asked } = context({ echarts: "/x/echarts.js" });
		const resolve = optionalPeerResolver();
		await resolve.call(ctx as never, "@codeatlasdev/ui/charts", "/app/a.svelte", {} as never);
		await resolve.call(ctx as never, "@codeatlasdev/ui/charts", "/app/b.svelte", {} as never);
		expect(asked).toHaveLength(1);
	});
});
