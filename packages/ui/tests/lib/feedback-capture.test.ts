import { describe, expect, it } from "bun:test";
import { createFeedbackCapture } from "../../src/lib/feedback/capture.js";

function fakeConsole() {
	const seen: string[] = [];
	const c = {
		log: (...a: unknown[]) => seen.push(`log:${a.join(" ")}`),
		info: (...a: unknown[]) => seen.push(`info:${a.join(" ")}`),
		warn: (...a: unknown[]) => seen.push(`warn:${a.join(" ")}`),
		error: (...a: unknown[]) => seen.push(`error:${a.join(" ")}`),
		debug: (...a: unknown[]) => seen.push(`debug:${a.join(" ")}`),
	};
	return { c: c as unknown as Console, seen, original: { ...c } };
}

describe("console buffer", () => {
	it("keeps at most 50 lines and drops the oldest", () => {
		const { c } = fakeConsole();
		const cap = createFeedbackCapture({ globals: { console: c } });
		cap.start();
		for (let i = 0; i < 60; i++) c.log(`line ${i}`);
		const lines = cap.consoleLines();
		expect(lines).toHaveLength(50);
		expect(lines[0].text).toBe("line 10");
		expect(lines[49].text).toBe("line 59");
		cap.stop();
	});
	it("takes the size from ring.console", () => {
		const { c } = fakeConsole();
		const cap = createFeedbackCapture({ ring: { console: 2 }, globals: { console: c } });
		cap.start();
		c.log("a");
		c.log("b");
		c.log("c");
		expect(cap.consoleLines().map((l) => l.text)).toEqual(["b", "c"]);
		cap.stop();
	});
	it("writes email@x.com as [email]", () => {
		const { c } = fakeConsole();
		const cap = createFeedbackCapture({ globals: { console: c } });
		cap.start();
		c.error("login failed for email@x.com", { id: 1 });
		expect(cap.consoleLines()[0]).toMatchObject({ level: "error" });
		expect(cap.consoleLines()[0].text).toBe('login failed for [email] {"id":1}');
		cap.stop();
	});
	it("still prints to the real console and stop() restores it", () => {
		const { c, seen, original } = fakeConsole();
		const cap = createFeedbackCapture({ globals: { console: c } });
		cap.start();
		c.warn("hi");
		expect(seen).toEqual(["warn:hi"]);
		cap.stop();
		expect(c.warn).toBe(original.warn);
		c.warn("later");
		expect(cap.consoleLines()).toHaveLength(1);
	});
	it("a second start() does not wrap twice", () => {
		const { c } = fakeConsole();
		const cap = createFeedbackCapture({ globals: { console: c } });
		cap.start();
		cap.start();
		c.log("once");
		expect(cap.consoleLines()).toHaveLength(1);
		cap.stop();
	});
	it("a value that cannot be written (a cycle) does not throw", () => {
		const { c } = fakeConsole();
		const cap = createFeedbackCapture({ globals: { console: c } });
		cap.start();
		const a: Record<string, unknown> = {};
		a.self = a;
		expect(() => c.log(a)).not.toThrow();
		expect(cap.consoleLines()).toHaveLength(1);
		cap.stop();
	});
});

describe("network buffer", () => {
	it("keeps at most 30 requests with method, redacted url, status and time", async () => {
		const { c } = fakeConsole();
		const real = (async () => new Response("ok", { status: 201 })) as unknown as typeof fetch;
		const g = { console: c, fetch: real };
		const cap = createFeedbackCapture({ globals: g });
		cap.start();
		for (let i = 0; i < 35; i++)
			await g.fetch(`https://x.com/a/${i}?token=s3cret`, { method: "POST" });
		const rows = cap.networkEntries();
		expect(rows).toHaveLength(30);
		expect(rows[29]).toMatchObject({ method: "POST", status: 201 });
		expect(rows[29].url).toBe("https://x.com/a/34?token=%5Bhidden%5D");
		expect(rows[29].ms).toBeGreaterThanOrEqual(0);
		cap.stop();
	});
	it("a failed request is recorded with status null and the error still reaches the caller", async () => {
		const { c } = fakeConsole();
		const g = {
			console: c,
			fetch: (async () => {
				throw new TypeError("offline");
			}) as unknown as typeof fetch,
		};
		const cap = createFeedbackCapture({ globals: g });
		cap.start();
		await expect(g.fetch("/x")).rejects.toThrow("offline");
		expect(cap.networkEntries()[0]).toMatchObject({ method: "GET", status: null });
		cap.stop();
	});
	it("stop() puts the original fetch back", () => {
		const { c } = fakeConsole();
		const real = (async () => new Response("")) as unknown as typeof fetch;
		const g = { console: c, fetch: real };
		const cap = createFeedbackCapture({ globals: g });
		cap.start();
		expect(g.fetch).not.toBe(real);
		cap.stop();
		expect(g.fetch).toBe(real);
	});
});

describe("uncaught errors (#2354)", () => {
	function page() {
		const { c } = fakeConsole();
		const target = new EventTarget();
		const g = {
			console: c,
			addEventListener: target.addEventListener.bind(target),
			removeEventListener: target.removeEventListener.bind(target),
		};
		const emit = (type: string, fields: object) =>
			target.dispatchEvent(Object.assign(new Event(type), fields));
		return { c, emit, cap: createFeedbackCapture({ globals: g }) };
	}

	it("records an uncaught error and an unhandled rejection, redacted", () => {
		const { cap, emit } = page();
		cap.start();
		const error = new Error("boom for a@b.com");
		emit("error", { error, message: error.message });
		emit("unhandledrejection", { reason: "denied to c@d.com" });
		emit("error", { error: null, message: "Script error." });
		const lines = cap.consoleLines();
		expect(lines.map((l) => l.level)).toEqual(["error", "error", "error"]);
		expect(lines[0].text).toStartWith("Uncaught ");
		expect(lines[0].text).toContain("boom for [email]");
		expect(lines[1].text).toBe("Unhandled rejection: denied to [email]");
		expect(lines[2].text).toBe("Uncaught Script error.");
		cap.stop();
	});

	it("an error also written to console.error is kept once, in either order", () => {
		const { c, cap, emit } = page();
		cap.start();
		const first = new Error("first");
		c.error(first);
		emit("error", { error: first, message: "first" });
		const second = new Error("second");
		emit("unhandledrejection", { reason: second });
		c.error("Uncaught (in promise)", second);
		expect(cap.consoleLines()).toHaveLength(2);
		cap.stop();
	});

	it("stop() removes the listeners", () => {
		const { cap, emit } = page();
		cap.start();
		cap.stop();
		emit("error", { error: new Error("late"), message: "late" });
		emit("unhandledrejection", { reason: "late" });
		expect(cap.consoleLines()).toEqual([]);
	});
});
