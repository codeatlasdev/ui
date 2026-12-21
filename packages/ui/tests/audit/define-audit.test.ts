import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { EventEmitter } from "node:events";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runtime } from "../../src/lib/testing/audit-runtime.ts";
import { parseShard, selectVisits } from "../../src/lib/testing/audit-shard.ts";
import { AUDIT_MATRIX, type AuditPage, defineAudit } from "../../src/lib/testing/define-audit.ts";

// #1071: defineAudit generates the config, the spec per visit, the shards and the report, with the verdict
// behaviours as the default. The page is a fake here; the browser behaviour is in release-audit.e2e.ts.

const names = (v: { scene: string; project: string }[]) => v.map((x) => `${x.project}/${x.scene}`);

describe("selectVisits", () => {
	const projects = [{ name: "p1" }, { name: "p2" }];
	const scenes = ["home", "orders", "orders/7"];

	it("is every scene in every project", () => {
		expect(selectVisits({ scenes, projects: ["p1", "p2"] })).toHaveLength(6);
	});
	it("filters the scenes by `only` (substring) and the projects by name", () => {
		const v = selectVisits({
			scenes,
			projects: ["p1", "p2"],
			only: ["orders"],
			projectFilter: ["p2"],
		});
		expect(names(v)).toEqual(["p2/orders", "p2/orders/7"]);
		expect(projects).toHaveLength(2);
	});
	it("a project filter naming nothing known throws", () => {
		expect(() => selectVisits({ scenes, projects: ["p1"], projectFilter: ["nope"] })).toThrow(
			/nope/
		);
	});
	it("an `only` that matches no scene throws instead of auditing nothing", () => {
		expect(() => selectVisits({ scenes, projects: ["p1"], only: ["zzz"] })).toThrow(/zzz/);
	});
	it("shards partition the visits: disjoint, complete and stable", () => {
		const all = selectVisits({ scenes, projects: ["p1", "p2"] });
		const parts = [1, 2, 3].map((i) =>
			selectVisits({ scenes, projects: ["p1", "p2"], shard: { index: i, total: 3 } })
		);
		expect(parts.flat().length).toBe(all.length);
		expect(new Set(names(parts.flat())).size).toBe(all.length);
		for (const p of parts) expect(p.length).toBeGreaterThan(0);
	});
	it("parseShard reads i/n and rejects the rest", () => {
		expect(parseShard("2/4")).toEqual({ index: 2, total: 4 });
		expect(parseShard(undefined)).toBeUndefined();
		for (const bad of ["0/4", "5/4", "a/b", "2", "1/0"])
			expect(() => parseShard(bad)).toThrow(/AUDIT_SHARD/);
	});
});

describe("AUDIT_MATRIX", () => {
	it("is four viewports in light and dark, touch on the phones", () => {
		expect(AUDIT_MATRIX).toHaveLength(8);
		expect(AUDIT_MATRIX.find((p) => p.name === "phone-360-dark")).toMatchObject({
			viewport: { width: 360, height: 800 },
			colorScheme: "dark",
			touch: true,
		});
		expect(AUDIT_MATRIX.find((p) => p.name === "desktop-1440-light")?.touch).toBe(false);
	});
});

type Calls = string[];
const fakePage = (calls: Calls): AuditPage => ({
	route: async () => void calls.push("route"),
	addInitScript: async () => void calls.push("init"),
	goto: async (u) => void calls.push(`goto ${u}`),
});

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "audit-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const projects = AUDIT_MATRIX.filter((p) => p.name.endsWith("-light"));
const ENV = { BASE_URL: "http://localhost:4321" };
const make = (
	over: Partial<Parameters<typeof defineAudit<AuditPage>>[0]> = {},
	env: Record<string, string> = ENV
) =>
	defineAudit<AuditPage>({
		scenes: [
			{ name: "home", path: "/" },
			{ name: "orders", path: "/orders" },
		],
		projects,
		detectors: { overflow: async () => [] },
		outDir: dir,
		env,
		...over,
	});
const visitAll = async (a: ReturnType<typeof make>, calls: Calls = []) => {
	const { expected } = await a.prepare();
	for (const v of expected) await a.visit(fakePage(calls), v.scene, v.project);
	return calls;
};

describe("defineAudit: config", () => {
	it("is a Playwright config: no retries, the matrix as projects, BASE_URL, client headers per project", () => {
		const c = make().config({ testDir: "./tests/audit", use: { channel: "chrome" } });
		expect(c.retries).toBe(0);
		expect(c.testDir).toBe("./tests/audit");
		expect(c.use.baseURL).toBe("http://localhost:4321");
		expect(c.projects.map((p) => p.name)).toEqual(projects.map((p) => p.name));
		const p = c.projects.find((x) => x.name === "phone-360-light");
		expect(p?.use).toMatchObject({
			channel: "chrome",
			viewport: { width: 360, height: 800 },
			colorScheme: "light",
			hasTouch: true,
			isMobile: true,
			reducedMotion: "reduce",
		});
		const ips = c.projects.map((x) => x.use.extraHTTPHeaders["X-Forwarded-For"]);
		expect(new Set(ips).size).toBe(ips.length);
	});

	it("refuses to build without an explicit BASE_URL", () => {
		expect(() => make({}, {}).config({ testDir: "." })).toThrow(/BASE_URL/);
	});

	it("keeps only the projects asked for in AUDIT_PROJECTS", () => {
		const c = make({}, { ...ENV, AUDIT_PROJECTS: "phone-360-light" }).config({ testDir: "." });
		expect(c.projects.map((p) => p.name)).toEqual(["phone-360-light"]);
	});
});

describe("defineAudit: a run", () => {
	it("a full run passes and writes the expected list and the report", async () => {
		const a = make();
		await visitAll(a);
		const v = await a.finish();
		expect(v.ok).toBe(true);
		expect(v.visited).toBe(8);
		expect(JSON.parse(readFileSync(join(dir, "expected-scenes.json"), "utf8")).scenes).toEqual([
			"home",
			"orders",
		]);
		expect(readFileSync(join(dir, "report.md"), "utf8").split("\n")[0]).toBe("8 of 8 visits");
		expect(JSON.parse(readFileSync(join(dir, "report.json"), "utf8")).ok).toBe(true);
	});

	it("a scene removed from the inventory after prepare is a missing visit and fails", async () => {
		const full = make();
		const { expected } = await full.prepare();
		const fewer = make({ scenes: [{ name: "home", path: "/" }] });
		for (const v of expected.filter((x) => x.scene === "home"))
			await fewer.visit(fakePage([]), v.scene, v.project);
		const verdict = await full.finish();
		expect(verdict.ok).toBe(false);
		expect(verdict.visited).toBe(4);
		expect(verdict.failures.join("\n")).toContain("missing visit: phone-360-light / orders");
	});

	it("a detector that throws fails the run", async () => {
		const a = make({
			detectors: {
				axe: async () => {
					throw new Error("page closed");
				},
			},
		});
		await visitAll(a);
		const v = await a.finish();
		expect(v.ok).toBe(false);
		expect(v.failures.join("\n")).toContain("detector axe threw");
	});

	it("a serious finding fails; a waiver with an issue and a ceiling lets it through", async () => {
		const detectors = {
			overflow: async () => [
				{ rule: "overflow-x", severity: "serious" as const, selector: "table.vendor" },
			],
		};
		const bad = make({ detectors });
		await visitAll(bad);
		expect((await bad.finish()).ok).toBe(false);

		const waiver = {
			detector: "overflow",
			scene: "home",
			rule: "overflow-x",
			selector: "table.vendor",
			ceiling: 4,
			issue: 99,
			reason: "vendor",
		};
		const ok = make({
			detectors: { overflow: detectors.overflow },
			waivers: [waiver, { ...waiver, scene: "orders" }],
		});
		await visitAll(ok);
		const v = await ok.finish();
		expect(v.ok).toBe(true);
		expect(readFileSync(join(dir, "report.md"), "utf8")).toContain("4 / 4");
	});

	it("a failed discovery fails the run; an empty one only removes scenes", async () => {
		const dynamic = (load: () => string[]) => [
			{
				source: "/api/ids",
				load,
				scene: (id: string) => ({ name: `order/${id}`, path: `/orders/${id}` }),
			},
		];
		const bad = make({
			dynamic: dynamic(() => {
				throw new Error("HTTP 500");
			}),
		});
		await visitAll(bad);
		const v = await bad.finish();
		expect(v.ok).toBe(false);
		expect(v.failures.join("\n")).toContain("discovery of /api/ids failed: HTTP 500");

		const empty = make({ dynamic: dynamic(() => []) });
		await visitAll(empty);
		expect((await empty.finish()).ok).toBe(true);
	});

	it("dynamic scenes become visits and the spec registers them from the expected list", async () => {
		const a = make({
			dynamic: [
				{
					source: "/api/ids",
					load: () => ["7", "9"],
					scene: (id) => ({ name: `order/${id}`, path: `/orders/${id}` }),
				},
			],
		});
		await a.prepare();
		const registered: string[] = [];
		a.register(((name: string) => void registered.push(name)) as never);
		expect(registered).toEqual(["home", "orders", "order/7", "order/9"]);
	});

	it("finish without prepare throws: nothing was expected", async () => {
		await expect(make().finish()).rejects.toThrow(/prepare/);
	});

	it("prepare clears the results of an earlier run", async () => {
		const a = make();
		await visitAll(a);
		await a.prepare();
		expect(existsSync(join(dir, "visits")) ? readdirSync(join(dir, "visits")) : []).toEqual([]);
	});
});

describe("defineAudit: a visit", () => {
	it("goes to the path, with the slow API only when AUDIT_SLOW_API=1", async () => {
		const fast: Calls = [];
		await visitAll(make(), fast);
		expect(fast).not.toContain("route");
		const slow: Calls = [];
		await visitAll(make({}, { ...ENV, AUDIT_SLOW_API: "1" }), slow);
		expect(slow).toContain("route");
		expect(slow.indexOf("route")).toBeLessThan(slow.indexOf("goto /"));
	});

	it("waits for the scene's ready hook before the detectors", async () => {
		const order: string[] = [];
		const a = make({
			scenes: [{ name: "home", path: "/", ready: async () => void order.push("ready") }],
			detectors: {
				x: async () => {
					order.push("detect");
					return [];
				},
			},
		});
		const { expected } = await a.prepare();
		await a.visit(fakePage([]), expected[0].scene, expected[0].project);
		expect(order).toEqual(["ready", "detect"]);
	});

	// #1851: a scene that throws while it hydrates fails the audit with the thrown message.
	it("reports what threw while the page loaded, under the runtime detector", async () => {
		const on = new EventEmitter();
		const page = {
			...fakePage([]),
			on: (event: string, handler: (...a: unknown[]) => void) => on.on(event, handler),
			goto: async () => void on.emit("pageerror", new TypeError("each_key_duplicate")),
		} as AuditPage;
		const a = make({ runtime: runtime() });
		const { expected } = await a.prepare();
		const rec = await a.visit(page, expected[0].scene, expected[0].project);
		expect(rec?.findings).toMatchObject([
			{ detector: "runtime", rule: "runtime-error", severity: "serious" },
		]);
		expect(rec?.findings[0].message).toContain("each_key_duplicate");
		const allowed = make({ runtime: runtime({ allow: ["each_key"] }) });
		await allowed.prepare();
		expect((await allowed.visit(page, expected[0].scene, expected[0].project))?.findings).toEqual(
			[]
		);
	});

	it("a visit that is not expected (filtered out) writes nothing and does not throw", async () => {
		const a = make({}, { ...ENV, AUDIT_ONLY: "home" });
		await a.prepare();
		const rec = await a.visit(fakePage([]), "orders", "phone-360-light");
		expect(rec).toBeNull();
	});

	it("an unknown scene or project throws", async () => {
		const a = make();
		await a.prepare();
		await expect(a.visit(fakePage([]), "nope", "phone-360-light")).rejects.toThrow(/nope/);
		await expect(a.visit(fakePage([]), "home", "tablet")).rejects.toThrow(/tablet/);
	});

	it("AUDIT_SHARD makes a shard expect only its own visits", async () => {
		const a = make({}, { ...ENV, AUDIT_SHARD: "1/2" });
		const { expected } = await a.prepare();
		const b = make({}, { ...ENV, AUDIT_SHARD: "2/2" });
		const other = await b.prepare();
		expect(expected.length).toBeGreaterThan(0);
		expect(other.expected.length).toBeGreaterThan(0);
		expect(expected.length + other.expected.length).toBe(8);
	});
});
