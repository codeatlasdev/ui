import { afterAll, describe, expect, it } from "bun:test";
import { join } from "node:path";
import type { AuditBrowser, AuditBrowserPage } from "../../src/cli/audit/browser.ts";
import { auditScreens } from "../../src/cli/audit/engine.ts";
import { parseHeaders } from "../../src/cli/audit/session.ts";
import { AuditSetupError } from "../../src/cli/audit/types.ts";
import { parseArgv } from "../../src/cli/main/argv.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

// #1852: routes behind a login. Every context the audit opens carries the session (a Playwright storage state) and
// the extra headers a proxy asks for; a login script runs once and its session is the one every visit reuses.

/** A browser that loads a blank page and records the options of every context it opens. */
function recordingBrowser() {
	const contexts: Record<string, unknown>[] = [];
	const sent: unknown[] = [];
	const page = {
		newSession: async () => ({
			on: () => {},
			send: async (method: string) => void sent.push(method),
		}),
		goto: async () => ({ status: () => 200 }),
		waitForLoadState: async () => {},
		addInitScript: async () => {},
		screenshot: async () => {},
		on: () => {},
		url: () => "http://x.test/",
		keyboard: { press: async () => {} },
		evaluate: async () => true,
	} as unknown as AuditBrowserPage;
	const browser = {
		newContext: async (options: Record<string, unknown>) => {
			contexts.push(options);
			return {
				newPage: async () => page,
				close: async () => {},
				storageState: async () => ({ cookies: [{ name: "sid", value: "s3cret" }], origins: [] }),
			};
		},
		close: async () => {},
	} as unknown as AuditBrowser;
	return { browser, contexts, page, sent };
}

const base = (launch: () => Promise<AuditBrowser>) => ({
	url: "http://x.test/",
	viewports: [390],
	schemes: ["light" as const],
	reflow: false as const,
	out: tmpDir("ca-audit-session-"),
	launch,
});

describe("audit behind a login (#1852)", () => {
	it("opens every context with the storage state and intercepts for the headers", async () => {
		const { browser, contexts, sent } = recordingBrowser();
		await auditScreens({
			...base(async () => browser),
			session: { storageState: "auth.json", headers: { "X-Forwarded-For": "10.0.0.1" } },
		});
		expect(contexts.length).toBeGreaterThan(0);
		for (const c of contexts) {
			expect(c.storageState).toBe("auth.json");
			expect(c.extraHTTPHeaders).toBeUndefined();
		}
		expect(sent).toEqual(contexts.map(() => "Fetch.enable"));
	});

	it("runs a login once, with the headers, and every visit reuses the session it left", async () => {
		const { browser, contexts, page } = recordingBrowser();
		const calls: unknown[] = [];
		await auditScreens({
			...base(async () => browser),
			session: {
				headers: { "X-Forwarded-For": "10.0.0.1" },
				login: async (p, info) => {
					calls.push([p === page, info.url]);
				},
			},
		});
		expect(calls).toEqual([[true, "http://x.test/"]]);
		const [login, ...visits] = contexts;
		expect(login?.extraHTTPHeaders).toBeUndefined();
		expect(visits.length).toBeGreaterThan(0);
		for (const c of visits)
			expect(c.storageState).toEqual({ cookies: [{ name: "sid", value: "s3cret" }], origins: [] });
	});

	it("a login that throws stops the audit with its message, before any route", async () => {
		const { browser } = recordingBrowser();
		const run = auditScreens({
			...base(async () => browser),
			session: {
				login: async () => {
					throw new Error("bad password");
				},
			},
		});
		await expect(run).rejects.toBeInstanceOf(AuditSetupError);
		await expect(run).rejects.toThrow("login: bad password");
	});
});

describe("--header and repeated flags (#1852)", () => {
	it("parses 'Name: value' pairs, keeping a colon inside the value", () => {
		expect(parseHeaders(["X-Forwarded-For: 10.0.0.1", "Authorization: Basic a:b"])).toEqual({
			"X-Forwarded-For": "10.0.0.1",
			Authorization: "Basic a:b",
		});
		expect(() => parseHeaders(["no colon"])).toThrow(AuditSetupError);
	});

	it("reads every value of a repeated flag, and none of them is a positional argument", () => {
		const a = parseArgv(["audit", "http://x", "/a", "--header", "A: 1", "--header", "B: 2", "/b"]);
		expect(a.all("header")).toEqual(["A: 1", "B: 2"]);
		expect(a.args).toEqual(["http://x", "/a", "/b"]);
		expect(parseArgv(["audit", "--storage-state", join("x", "auth.json"), "u"]).args).toEqual([
			"u",
		]);
	});
});
