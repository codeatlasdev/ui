import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { AuditOptions } from "../../src/cli/audit/engine.ts";
import { AuditSetupError } from "../../src/cli/audit/types.ts";
import type { AuditReport } from "../../src/cli/audit/types.ts";
import { emit } from "../../src/cli/check/emit.ts";
import { stopAudit } from "../../src/cli/check/stop-audit.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp.ts";

afterAll(cleanTmp);

// #1810: before the agent stops, the routes it changed are audited on the dev server. git and the audit are
// replaced: the app is a folder with two pages, `changed` is what `git diff` reports.
function app(changed: string[]) {
	const cwd = tmpDir("ca-stop-audit-");
	const files = ["src/routes/x/+page.svelte", "src/routes/+page.svelte", "src/app.css"];
	for (const f of files) {
		mkdirSync(dirname(join(cwd, f)), { recursive: true });
		writeFileSync(join(cwd, f), "");
	}
	const git = (args: string[]) =>
		args[0] === "diff" ? changed : args.includes("--cached") ? files : [];
	return { cwd, git };
}
const URL_OK = () => ({ url: "http://localhost:7231", service: "web" }) as const;
const report = (rendered: boolean, severity?: "error" | "warn"): AuditReport => {
	const findings = severity
		? [
				{
					rule: "label-overflow",
					severity,
					route: "/x",
					scheme: "light",
					viewport: { width: 390, height: 844 },
					measured: "runs 12px past",
					fix: "Let it take its width.",
					selector: "button",
				},
			]
		: [];
	const route = {
		route: "/x",
		url: "http://localhost:7231/x",
		rendered,
		findings,
		captures: [],
		notes: [],
	};
	return {
		url: "http://localhost:7231",
		viewports: [390, 1280],
		reflow: 320,
		schemes: ["light"],
		out: "/tmp/out",
		routes: [rendered ? route : { ...route, reason: "HTTP 500" }],
		findings,
	} as never;
};

describe("stopAudit (#1810)", () => {
	it("audits the changed route lightly and blocks on an error finding", async () => {
		const { cwd, git } = app(["src/routes/x/+page.svelte"]);
		let seen: AuditOptions | undefined;
		const r = await stopAudit(cwd, {
			git,
			devUrl: URL_OK,
			audit: async (o) => {
				seen = o;
				return report(true, "error");
			},
		});
		expect(seen).toMatchObject({
			url: "http://localhost:7231",
			routes: ["/x"],
			viewports: [390, 1280],
			schemes: ["light"],
			reflow: false,
			tap: false,
		});
		expect(r.block).toContain("label-overflow");
		expect(r.block).toContain("`codeatlas-ui audit /x`");
	});

	it("blocks on a route that does not render, and lets a warning through", async () => {
		const { cwd, git } = app(["src/routes/x/+page.svelte"]);
		expect(
			(await stopAudit(cwd, { git, devUrl: URL_OK, audit: async () => report(false) })).block
		).toContain("HTTP 500");
		const warn = app(["src/routes/x/+page.svelte"]);
		expect(
			await stopAudit(warn.cwd, {
				git: warn.git,
				devUrl: URL_OK,
				audit: async () => report(true, "warn"),
			})
		).toEqual({});
	});

	it("does not audit the same changes again once they passed", async () => {
		const { cwd, git } = app(["src/routes/x/+page.svelte"]);
		let runs = 0;
		const deps = { git, devUrl: URL_OK, audit: async () => (runs++, report(true)) };
		expect(await stopAudit(cwd, deps)).toEqual({});
		expect(await stopAudit(cwd, deps)).toEqual({});
		expect(runs).toBe(1);
	});

	it("skips with a note when there is no dev server, no Playwright or no time, and never blocks", async () => {
		const { cwd, git } = app(["src/routes/x/+page.svelte"]);
		const never = async () => {
			throw new Error("audit must not run");
		};
		expect(
			await stopAudit(cwd, {
				git,
				devUrl: () => ({ url: null, reason: "web is failed" }),
				audit: never,
			})
		).toEqual({
			note: "audit skipped: web is failed",
		});
		const setup = async () => {
			throw new AuditSetupError("playwright is not installed");
		};
		expect(await stopAudit(cwd, { git, devUrl: URL_OK, audit: setup })).toEqual({
			note: "audit skipped: playwright is not installed",
		});
		const slow = () => new Promise<AuditReport>(() => {});
		expect(await stopAudit(cwd, { git, devUrl: URL_OK, audit: slow, deadlineMs: 20 })).toEqual({
			note: "audit skipped: over 0.02 s on http://localhost:7231",
		});
	});

	it("does nothing when no route changed", async () => {
		const { cwd, git } = app(["src/app.css"]);
		const fail = () => {
			throw new Error("must not look for a dev server");
		};
		expect(await stopAudit(cwd, { git, devUrl: fail })).toEqual({});
	});
});

describe("the start hook names the dev server (#1810)", () => {
	const none = { files: [], findings: [], errors: [] };
	it("says where audit_screen points, or why nothing was found", () => {
		expect(emit("omp-start", none, { start: { dev: URL_OK(), audits: false } })).toContain(
			"The dev server is http://localhost:7231 (Atlas service web)"
		);
		const down = { url: null, reason: "web is failed" } as const;
		expect(emit("omp-start", none, { start: { dev: down, audits: false } })).toContain(
			"No dev server was found (web is failed)"
		);
	});

	it("mentions the stop hook's audit only when the app opted in (#2122)", () => {
		const text = (audits: boolean) => emit("omp-start", none, { start: { dev: URL_OK(), audits } });
		expect(text(false)).not.toContain("Before you stop");
		expect(text(true)).toContain("Before you stop, a hook audits the routes you changed there.");
	});
});
