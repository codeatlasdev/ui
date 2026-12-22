import { afterAll, describe, expect, it } from "bun:test";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AuditBrowser, AuditBrowserPage } from "../../src/cli/audit/browser.ts";
import { auditScreens } from "../../src/cli/audit/engine.ts";
import { observeRuntime, type RuntimePage } from "../../src/lib/testing/audit-runtime.ts";

// #1851: a component that threw during hydration left a page that rendered (its skeleton never removed) and the
// audit passed it. What broke at runtime is a finding: uncaught errors, console errors and the app's failed requests.

const out = mkdtempSync(join(tmpdir(), "ca-audit-runtime-"));
afterAll(() => rmSync(out, { recursive: true, force: true }));

const ORIGIN = "http://x.test";
const page = () => new EventEmitter() as EventEmitter & RuntimePage;
const thrown = (message: string) => {
	const e = new TypeError(message);
	e.stack = `TypeError: ${message}\n    at Chart.svelte (http://x.test/_app/chart.js:12:4)\n    at run (http://x.test/_app/x.js:1:1)`;
	return e;
};
const console_ = (type: string, text: string) => ({
	type: () => type,
	text: () => text,
	location: () => ({ url: "http://x.test/_app/a.js", lineNumber: 9, columnNumber: 0 }),
});
const response = (url: string, status: number) => ({ url: () => url, status: () => status });
const failed = (url: string, errorText: string) => ({
	url: () => url,
	failure: () => ({ errorText }),
});

describe("observeRuntime", () => {
	it("reports an uncaught error with its first frame, serious", () => {
		const p = page();
		const obs = observeRuntime(p, { origin: ORIGIN });
		p.emit("pageerror", thrown("each_key_duplicate"));
		expect(obs.findings()).toEqual([
			{
				detector: "runtime-error",
				severity: "error",
				message:
					"uncaught TypeError: each_key_duplicate at Chart.svelte (http://x.test/_app/chart.js:12:4)",
			},
		]);
	});

	it("reports a part of the page that did not hydrate as an error: its controls are dead (#2281)", () => {
		const p = page();
		const obs = observeRuntime(p, { origin: ORIGIN });
		p.emit(
			"console",
			console_("error", "[astro-island] Error hydrating /src/Shell.svelte Svelte error")
		);
		p.emit("console", console_("error", "Hydration failed because the server HTML did not match"));
		p.emit("console", console_("warning", "[svelte] hydration_mismatch"));
		expect(obs.findings().map((f) => f.severity)).toEqual(["error", "error", "warn"]);
	});

	it("reports the app's failed requests, not a third party's nor an aborted one", () => {
		const p = page();
		const obs = observeRuntime(p, { origin: ORIGIN });
		p.emit("response", response("http://x.test/api/orders", 500));
		p.emit("response", response("http://x.test/img/a.png", 404));
		p.emit("response", response("http://x.test/", 200));
		p.emit("response", response("https://cdn.other.test/a.js", 503));
		p.emit("requestfailed", failed("http://x.test/api/stream", "net::ERR_ABORTED"));
		p.emit("requestfailed", failed("http://x.test/api/live", "net::ERR_CONNECTION_REFUSED"));
		expect(obs.findings().map((f) => [f.severity, f.message])).toEqual([
			["error", "HTTP 500 http://x.test/api/orders"],
			["warn", "HTTP 404 http://x.test/img/a.png"],
			["warn", "net::ERR_CONNECTION_REFUSED http://x.test/api/live"],
		]);
	});

	it("reports console errors and warnings once each, minus the allow-list and resource logs", () => {
		const p = page();
		const obs = observeRuntime(p, {
			origin: ORIGIN,
			allow: ["[HMR]", /^console\.warn: Deprecated/],
		});
		for (let i = 0; i < 3; i++) p.emit("console", console_("error", "Cannot read x\nstack"));
		p.emit("console", console_("warning", "[ca-ui] IconButton needs an aria-label"));
		p.emit("console", console_("warning", "Deprecated API"));
		p.emit("console", console_("log", "[HMR] connected"));
		p.emit("console", console_("error", "[HMR] lost connection"));
		p.emit("console", console_("error", "Failed to load resource: 404"));
		expect(obs.findings().map((f) => [f.severity, f.message])).toEqual([
			["warn", "console.error: Cannot read x at http://x.test/_app/a.js:10 (3 times)"],
			[
				"warn",
				"console.warn: [ca-ui] IconButton needs an aria-label at http://x.test/_app/a.js:10",
			],
		]);
	});
});

/** A page that renders and passes every detector, and throws while it hydrates when `crash` is set. */
function browserWhere(crash: boolean): AuditBrowser {
	const emitter = new EventEmitter();
	const p = {
		goto: async () => {
			if (crash) emitter.emit("pageerror", thrown("each_key_duplicate"));
			return { status: () => 200 };
		},
		waitForLoadState: async () => {},
		addInitScript: async () => {},
		screenshot: async () => {},
		on: (event: string, handler: (...args: unknown[]) => void) => emitter.on(event, handler),
		url: () => `${ORIGIN}/`,
		mainFrame: () => ({}),
		route: async () => {},
		unroute: async () => {},
		keyboard: { press: async () => {} },
		emulateMedia: async () => {},
		setViewportSize: async () => {},
		evaluate: async (fn: { name: string }) => {
			if (fn.name === "scrollThrough") return { steps: 0, capped: false };
			if (fn.name === "isBlank") return false;
			if (fn.name === "inPage") return { findings: [], more: false };
			if (fn.name === "scrollTo") return undefined;
			return [];
		},
	} as unknown as AuditBrowserPage;
	return {
		newContext: async () => ({
			newPage: async () => p,
			storageState: async () => ({ cookies: [], origins: [] }),
			close: async () => {},
		}),
		close: async () => {},
	};
}

describe("codeatlas-ui audit, runtime", () => {
	const run = (crash: boolean) =>
		auditScreens({
			url: `${ORIGIN}/`,
			viewports: [390],
			schemes: ["light"],
			reflow: false,
			tap: false,
			out,
			launch: async () => browserWhere(crash),
		});

	it("fails a route that throws during hydration, naming the error", async () => {
		const report = await run(true);
		const runtime = report.findings.filter((f) => f.rule === "runtime-error");
		expect(runtime).toHaveLength(1);
		expect(runtime[0].severity).toBe("error");
		expect(runtime[0].measured).toContain("each_key_duplicate");
		expect(runtime[0].fix.length).toBeGreaterThan(0);
	});

	it("reports nothing at runtime on a clean route", async () => {
		const report = await run(false);
		expect(report.findings.filter((f) => /runtime-error|failed-request/.test(f.rule))).toEqual([]);
	});
});
