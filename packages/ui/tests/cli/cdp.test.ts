import { afterEach, describe, expect, it } from "bun:test";
import { CdpConnection } from "../../src/cli/cdp/connection.ts";
import { type ChromeLookup, findChrome } from "../../src/cli/cdp/find-chrome.ts";
import { NO_BROWSER, openBrowser } from "../../src/cli/cdp/open.ts";
import { callExpression } from "../../src/cli/cdp/serialize.ts";

// #2216: the audit without Playwright. The driver itself was measured against Playwright by hand; here, what decides
// which browser runs, what reaches the page, and what a person reads when nothing can.
const has =
	(...paths: string[]) =>
	(p: string) =>
		paths.includes(p);
const none: ChromeLookup = { platform: "linux", env: { PATH: "/usr/bin" }, exists: () => false };

describe("findChrome", () => {
	const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
	const edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
	it("finds the installed browser of each system", () => {
		expect(findChrome({ platform: "darwin", env: { HOME: "/Users/a" }, exists: has(mac) })).toBe(
			mac
		);
		const home = `/Users/a${mac}`;
		expect(findChrome({ platform: "darwin", env: { HOME: "/Users/a" }, exists: has(home) })).toBe(
			home
		);
		expect(findChrome({ ...none, exists: has("/usr/bin/chromium") })).toBe("/usr/bin/chromium");
		const env = {
			PROGRAMFILES: "C:\\Program Files",
			"PROGRAMFILES(X86)": "C:\\Program Files (x86)",
		};
		expect(findChrome({ platform: "win32", env, exists: has(edge) })).toBe(edge);
		expect(findChrome(none)).toBeNull();
	});

	it("CHROME_PATH wins, and a wrong one is an error", () => {
		const env = { CHROME_PATH: "/opt/chrome", PATH: "/usr/bin" };
		const exists = has("/opt/chrome", "/usr/bin/chromium");
		expect(findChrome({ platform: "linux", env, exists })).toBe("/opt/chrome");
		expect(() => findChrome({ platform: "linux", env, exists: () => false })).toThrow(
			"CHROME_PATH=/opt/chrome does not exist"
		);
	});
});

describe("openBrowser", () => {
	const pw = { close: async () => {} };
	it("uses the project's Playwright first", async () => {
		const opened = await openBrowser({ playwright: async () => pw, lookup: none });
		expect(opened).toMatchObject({ browser: pw, using: "Playwright" });
	});

	it("says why Playwright failed and what to do when nothing is installed", async () => {
		const playwright = () => Promise.reject(new Error("Executable doesn't exist\nmore"));
		await expect(openBrowser({ playwright, lookup: none })).rejects.toThrow(
			`Executable doesn't exist\n${NO_BROWSER}`
		);
		await expect(openBrowser({ playwright: null, lookup: none })).rejects.toThrow(NO_BROWSER);
	});

	it("refuses a login module without Playwright, naming the way that works", async () => {
		const o = { needsPlaywright: "--login", lookup: none };
		for (const choice of [{ playwright: null }, { playwright: async () => pw, cdp: "http://x" }])
			await expect(openBrowser({ ...o, ...choice })).rejects.toThrow("--storage-state auth.json");
	});

	it("tells how to start the browser when nothing answers at --cdp", async () => {
		const free = Bun.serve({ port: 0, fetch: () => new Response("") });
		const { port } = free;
		await free.stop(true);
		await expect(
			openBrowser({ playwright: null, cdp: `http://127.0.0.1:${port}` })
		).rejects.toThrow(`--remote-debugging-port=${port}`);
	});
});

describe("callExpression", () => {
	it("carries what JSON loses: RegExp, undefined and infinity", () => {
		const arg = [[/<b>"x"\/i/gi, undefined], { max: Number.POSITIVE_INFINITY, text: "a\u2028b" }];
		// oxlint-disable-next-line no-eval -- the expression is what the browser evaluates
		const back = (0, eval)(callExpression((a: never) => a, arg));
		expect(back).toEqual(arg);
		expect(back[0][0].flags).toBe("gi");
	});
});

describe("CdpConnection", () => {
	let server: ReturnType<typeof Bun.serve> | undefined;
	afterEach(() => server?.stop(true));

	it("routes answers, events of a session and errors, and fails what waits when the browser goes", async () => {
		server = Bun.serve({
			port: 0,
			fetch: (r, s) => (s.upgrade(r, { data: undefined }) ? undefined : new Response("")),
			websocket: {
				message(ws, raw) {
					const { id, method, sessionId } = JSON.parse(String(raw));
					if (method === "Bad")
						ws.send(JSON.stringify({ id, error: { message: "no such method" } }));
					else if (method === "Quit") ws.close();
					else {
						ws.send(JSON.stringify({ sessionId, method: "Page.seen", params: { method } }));
						ws.send(JSON.stringify({ id, sessionId, result: { sessionId: sessionId ?? null } }));
					}
				},
			},
		});
		const c = await CdpConnection.open(`ws://127.0.0.1:${server.port}`);
		const [a, b] = [c.session("a"), c.session("b")];
		const seen: string[] = [];
		a.on("Page.seen", (p) => seen.push(`a ${p.method}`));
		b.on("Page.seen", (p) => seen.push(`b ${p.method}`));
		expect(await Promise.all([a.send("One"), b.send("Two"), c.send("Three")])).toEqual([
			{ sessionId: "a" },
			{ sessionId: "b" },
			{ sessionId: null },
		]);
		expect(seen).toEqual(["a One", "b Two"]);
		await expect(a.send("Bad")).rejects.toThrow("no such method");
		await expect(a.send("Quit")).rejects.toThrow("the browser closed");
		await expect(a.send("One")).rejects.toThrow("the browser closed");
	});
});
