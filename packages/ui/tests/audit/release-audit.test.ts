import { describe, expect, it } from "bun:test";
import {
	type AuditFinding,
	auditVerdict,
	auditVisit,
	clientHeaders,
	discover,
	expectedVisits,
	formatReport,
	requireBaseUrl,
	slowApi,
	slowApiEnabled,
	slowDelay,
	type VisitRecord,
	type Waiver,
} from "../../src/lib/testing/release-audit.ts";

// #1071: the verdict of a release audit. It fails on what is MISSING (a visit, a detector that threw, a
// discovery that errored), not only on what was found, and an exception is narrow, capped and owned by an issue.

const SCENES = ["home", "orders"];
const PROJECTS = ["phone-360", "desktop-1440"];
const expected = expectedVisits(SCENES, PROJECTS);

const finding = (over: Partial<AuditFinding> = {}): AuditFinding => ({
	detector: "overflow",
	scene: "home",
	rule: "overflow-x",
	severity: "serious",
	selector: "main > table.orders",
	...over,
});
const clean = (): VisitRecord[] =>
	expected.map((v) => ({ ...v, findings: [], errors: [] }) as VisitRecord);
const waiver = (over: Partial<Waiver> = {}): Waiver => ({
	detector: "overflow",
	scene: "home",
	rule: "overflow-x",
	selector: "table.orders",
	ceiling: 1,
	issue: 1234,
	reason: "third-party table widget, vendor fix pending",
	...over,
});
const withFindings = (findings: AuditFinding[]): VisitRecord[] => {
	const v = clean();
	v[0] = { ...v[0], findings };
	return v;
};

describe("expectedVisits", () => {
	it("is the scenes times the projects", () => {
		expect(expected).toHaveLength(4);
		expect(expected).toContainEqual({ scene: "orders", project: "phone-360" });
	});
});

describe("auditVerdict: what is missing fails", () => {
	it("a full clean run passes", () => {
		const v = auditVerdict({ expected, visits: clean() });
		expect(v.ok).toBe(true);
		expect(v.visited).toBe(4);
		expect(v.failures).toEqual([]);
	});

	it("a visit with no result file fails and names the scene and project", () => {
		const v = auditVerdict({ expected, visits: clean().slice(1) });
		expect(v.ok).toBe(false);
		expect(v.visited).toBe(3);
		expect(v.missing).toEqual([{ scene: "home", project: "phone-360" }]);
		expect(v.failures.join("\n")).toContain("missing visit: phone-360 / home");
	});

	it("a detector that threw fails even though the visit has no findings", () => {
		const visits = clean();
		visits[2] = { ...visits[2], errors: [{ detector: "axe", message: "page closed" }] };
		const v = auditVerdict({ expected, visits });
		expect(v.ok).toBe(false);
		expect(v.errors).toHaveLength(1);
		expect(v.failures.join("\n")).toContain("detector axe threw");
		expect(v.failures.join("\n")).toContain("page closed");
	});

	it("a failed discovery fails; an empty one does not", () => {
		const bad = auditVerdict({
			expected,
			visits: clean(),
			discovery: [{ source: "/api/orders/ids", ids: [], error: "HTTP 500" }],
		});
		expect(bad.ok).toBe(false);
		expect(bad.failures.join("\n")).toContain("discovery of /api/orders/ids failed: HTTP 500");
		const empty = auditVerdict({
			expected,
			visits: clean(),
			discovery: [{ source: "/api/orders/ids", ids: [] }],
		});
		expect(empty.ok).toBe(true);
	});

	it("an audit that expected nothing proves nothing and fails", () => {
		const v = auditVerdict({ expected: [], visits: [] });
		expect(v.ok).toBe(false);
		expect(v.failures.join("\n")).toContain("no visits expected");
	});
});

describe("auditVerdict: findings and exceptions", () => {
	it("a serious finding with no exception fails", () => {
		const v = auditVerdict({ expected, visits: withFindings([finding()]) });
		expect(v.ok).toBe(false);
		expect(v.unwaived).toHaveLength(1);
	});

	it("a moderate or minor finding is counted and does not fail", () => {
		const v = auditVerdict({
			expected,
			visits: withFindings([finding({ severity: "moderate" }), finding({ severity: "minor" })]),
		});
		expect(v.ok).toBe(true);
		expect(v.notes).toBe(2);
	});

	it("an exception matching detector, scene, rule and selector part waives it", () => {
		const v = auditVerdict({
			expected,
			visits: withFindings([finding()]),
			waivers: [waiver()],
		});
		expect(v.ok).toBe(true);
		expect(v.waivers[0]).toMatchObject({ found: 1, ceiling: 1 });
	});

	it.each([
		["detector", { detector: "text" }],
		["scene", { scene: "orders" }],
		["rule", { rule: "scroll-x" }],
		["selector part", { selector: "table.invoices" }],
	] as const)("an exception for another %s does not match", (_, over) => {
		const v = auditVerdict({
			expected,
			visits: withFindings([finding()]),
			waivers: [waiver(over)],
		});
		expect(v.ok).toBe(false);
		expect(v.expired).toHaveLength(1);
	});

	it("findings above the ceiling fail; the ones within it are waived", () => {
		const two = [finding(), finding({ selector: "main > table.orders:nth-child(2)" })];
		const v = auditVerdict({
			expected,
			visits: withFindings(two),
			waivers: [waiver({ ceiling: 1 })],
		});
		expect(v.ok).toBe(false);
		expect(v.unwaived).toHaveLength(1);
		expect(v.waivers[0]).toMatchObject({ found: 2, ceiling: 1 });
		expect(formatReport(v)).toContain("2 / 1");
	});

	it("the ceiling counts across projects", () => {
		const visits = clean().map((r) => ({ ...r, findings: r.scene === "home" ? [finding()] : [] }));
		const v = auditVerdict({ expected, visits, waivers: [waiver({ ceiling: 2 })] });
		expect(v.ok).toBe(true);
		expect(v.waivers[0].found).toBe(2);
	});

	it("an exception that matches nothing is expired and reported, without failing", () => {
		const v = auditVerdict({ expected, visits: clean(), waivers: [waiver()] });
		expect(v.ok).toBe(true);
		expect(v.expired).toHaveLength(1);
		expect(formatReport(v)).toContain("expired");
	});

	it("an exception only waives serious findings", () => {
		const v = auditVerdict({
			expected,
			visits: withFindings([finding({ severity: "moderate" })]),
			waivers: [waiver()],
		});
		expect(v.expired).toHaveLength(1);
	});

	it.each([
		["no issue", { issue: 0 }],
		["no reason", { reason: " " }],
		["no ceiling", { ceiling: 0 }],
		["a fractional ceiling", { ceiling: 1.5 }],
		["no selector part", { selector: "" }],
		["no scene", { scene: "" }],
	] as const)("an exception with %s is rejected", (_, over) => {
		expect(() => auditVerdict({ expected, visits: clean(), waivers: [waiver(over)] })).toThrow(
			/waiver/i
		);
	});
});

describe("formatReport", () => {
	it("starts with N of M visits", () => {
		const v = auditVerdict({ expected, visits: clean().slice(1) });
		expect(formatReport(v).split("\n")[0]).toBe("3 of 4 visits");
	});

	it("says FAIL with the reasons, or PASS", () => {
		expect(formatReport(auditVerdict({ expected, visits: clean() }))).toContain("PASS");
		const failed = formatReport(auditVerdict({ expected, visits: clean().slice(1) }));
		expect(failed).toContain("FAIL");
		expect(failed).toContain("missing visit");
	});
});

describe("auditVisit", () => {
	it("stamps detector, scene and project on what a detector returns", async () => {
		const r = await auditVisit("home", "phone-360", {
			overflow: async () => [{ rule: "overflow-x", severity: "serious", selector: "main" }],
		});
		expect(r).toMatchObject({ scene: "home", project: "phone-360", errors: [] });
		expect(r.findings[0]).toMatchObject({
			detector: "overflow",
			scene: "home",
			project: "phone-360",
		});
	});

	it("keeps going when a detector throws and records the error", async () => {
		const r = await auditVisit("home", "phone-360", {
			axe: async () => {
				throw new Error("boom");
			},
			text: async () => [{ rule: "clipped", severity: "minor" }],
		});
		expect(r.errors).toEqual([{ detector: "axe", message: "boom" }]);
		expect(r.findings).toHaveLength(1);
	});
});

describe("discover", () => {
	it("returns the ids", async () => {
		expect(await discover("/api/ids", async () => ["a", "b"])).toEqual({
			source: "/api/ids",
			ids: ["a", "b"],
		});
	});

	it("turns a throw into an error, not into an empty list", async () => {
		const d = await discover("/api/ids", async () => {
			throw new Error("HTTP 500");
		});
		expect(d.error).toBe("HTTP 500");
		expect(d.ids).toEqual([]);
	});
});

describe("slow API", () => {
	it("is deterministic per URL and inside the range", () => {
		const a = slowDelay("http://x/api/orders?page=1");
		expect(slowDelay("http://x/api/orders?page=1")).toBe(a);
		for (const u of ["/api/a", "/api/b", "/api/c", "/api/d", "/api/e"]) {
			const d = slowDelay(u);
			expect(d).toBeGreaterThanOrEqual(300);
			expect(d).toBeLessThanOrEqual(1500);
		}
		const spread = new Set(Array.from({ length: 20 }, (_, i) => slowDelay(`/api/item/${i}`)));
		expect(spread.size).toBeGreaterThan(10);
	});

	it("honours the range and the seed", () => {
		for (let i = 0; i < 50; i++)
			expect(slowDelay(`/api/${i}`, { min: 10, max: 12 })).toBeGreaterThanOrEqual(10);
		for (let i = 0; i < 50; i++)
			expect(slowDelay(`/api/${i}`, { min: 10, max: 12 })).toBeLessThanOrEqual(12);
		expect(slowDelay("/api/a", { seed: "1" })).not.toBe(slowDelay("/api/a", { seed: "2" }));
		expect(slowDelay("/api/a", { min: 500, max: 500 })).toBe(500);
		expect(() => slowDelay("/api/a", { min: 900, max: 100 })).toThrow();
	});

	it("is on only for AUDIT_SLOW_API=1", () => {
		expect(slowApiEnabled({ AUDIT_SLOW_API: "1" })).toBe(true);
		expect(slowApiEnabled({ AUDIT_SLOW_API: "0" })).toBe(false);
		expect(slowApiEnabled({})).toBe(false);
	});

	it("routes **/api/** and holds each request for its delay before continuing", async () => {
		let pattern: unknown;
		let handler:
			| ((r: { request(): { url(): string }; continue(): Promise<void> }) => unknown)
			| undefined;
		const slept: number[] = [];
		await slowApi(
			{
				route: async (p, h) => {
					pattern = p;
					handler = h as typeof handler;
				},
			},
			{ sleep: async (ms) => void slept.push(ms) }
		);
		expect(pattern).toBe("**/api/**");
		const events: string[] = [];
		await handler?.({
			request: () => ({ url: () => "http://x/api/orders" }),
			continue: async () => void events.push("continue"),
		});
		expect(slept).toEqual([slowDelay("http://x/api/orders")]);
		expect(events).toEqual(["continue"]);
	});
});

describe("environment", () => {
	it("requires an explicit BASE_URL", () => {
		expect(() => requireBaseUrl({})).toThrow(/BASE_URL/);
		expect(() => requireBaseUrl({ BASE_URL: "" })).toThrow(/BASE_URL/);
		expect(() => requireBaseUrl({ BASE_URL: "localhost:4321" })).toThrow(/BASE_URL/);
		expect(requireBaseUrl({ BASE_URL: "http://localhost:4321/" })).toBe("http://localhost:4321");
	});

	it("gives each project its own client IP behind a proxy", () => {
		const a = clientHeaders("phone-360", PROJECTS);
		const b = clientHeaders("desktop-1440", PROJECTS);
		expect(a["X-Forwarded-For"]).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
		expect(a["X-Forwarded-For"]).not.toBe(b["X-Forwarded-For"]);
		expect(() => clientHeaders("tablet", PROJECTS)).toThrow(/tablet/);
	});
});
