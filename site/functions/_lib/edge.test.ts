import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { CACHE_CONTROL, edgeHeaders, loadPosts, loadReleases, renderedReleases, TTL } from "./edge";

// In-memory Cache API + scripted GitHub, so the freshness and outage rules are tested without a network.
const store = new Map<string, Response>();
const fakeCache = {
	match: async (k: Request | string) => store.get(typeof k === "string" ? k : k.url)?.clone(),
	put: async (k: Request | string, v: Response) =>
		void store.set(typeof k === "string" ? k : k.url, v.clone()),
};
const realFetch = globalThis.fetch;
let down = false;
let calls = 0;
let seen: Request[] = [];
let payload: unknown[] = [];

const rel = (v: string, extra: Record<string, unknown> = {}) => ({
	tag_name: `@codeatlasdev/ui@${v}`,
	body: `- ${v}`,
	draft: false,
	prerelease: v.includes("-"),
	published_at: "2026-10-12T10:00:00Z",
	...extra,
});

beforeEach(() => {
	store.clear();
	down = false;
	calls = 0;
	seen = [];
	payload = [rel("3.0.0"), rel("2.3.2")];
	(globalThis as unknown as { caches: unknown }).caches = { open: async () => fakeCache };
	globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
		calls++;
		seen.push(new Request(String(url instanceof Request ? url.url : url), init));
		if (down) throw new Error("GitHub is down");
		return Response.json(payload);
	}) as unknown as typeof fetch;
});
afterEach(() => {
	globalThis.fetch = realFetch;
});

describe("loadReleases", () => {
	test("reads the releases of codeatlasdev/ui and keeps only @codeatlasdev/ui@ tags", async () => {
		payload = [rel("3.0.0"), { ...rel("1.0.0"), tag_name: "v1.0.0" }];
		const r = await loadReleases();
		expect(r.stale).toBe(false);
		expect(r.releases.map((x) => x.version)).toEqual(["3.0.0"]);
		expect(seen[0].url).toContain(
			"https://api.github.com/repos/codeatlasdev/ui/releases?per_page=100"
		);
	});
	test("a cached answer is reused inside the TTL (no extra GitHub calls)", async () => {
		await loadReleases();
		const before = calls;
		await loadReleases();
		expect(calls).toBe(before);
	});
	test("?fresh=1 does not spend the GitHub quota", async () => {
		const ask = () =>
			renderedReleases(new Request("https://ui.codeatlas.com.br/changelog.json?fresh=1"), {});
		await ask();
		await ask();
		await ask();
		expect(calls).toBe(1);
	});
	test("GitHub down: serves the last good copy, flagged stale", async () => {
		await loadReleases();
		store.delete("https://cache.invalid/releases");
		down = true;
		const r = await loadReleases();
		expect(r.stale).toBe(true);
		expect(r.releases[0].version).toBe("3.0.0");
	});
	test("GitHub down and nothing cached: the error surfaces (the page falls back to its built body)", async () => {
		down = true;
		await expect(loadReleases()).rejects.toThrow();
	});
	test("a non-200 answer (rate limit) counts as down", async () => {
		await loadReleases();
		store.delete("https://cache.invalid/releases");
		globalThis.fetch = (async () =>
			new Response("rate limited", { status: 403 })) as unknown as typeof fetch;
		expect((await loadReleases()).stale).toBe(true);
	});
	test("a token, when configured, is sent as a bearer", async () => {
		await loadReleases({ token: "t0k" });
		expect(seen[0].headers.get("authorization")).toBe("Bearer t0k");
		store.clear();
		await loadReleases();
		expect(seen.at(-1)?.headers.get("authorization")).toBeNull();
	});
	test("an empty list is an error, never an empty page", async () => {
		payload = [];
		await expect(loadReleases()).rejects.toThrow("no published release");
	});
});

describe("CACHE_CONTROL", () => {
	test("a minute fresh, long stale-while-revalidate", () => {
		expect(TTL).toBe(60);
		expect(CACHE_CONTROL).toContain("s-maxage=60");
		expect(CACHE_CONTROL).toContain("stale-while-revalidate");
	});
});

describe("edgeHeaders", () => {
	test("carry what _headers gives static files (Pages does not apply it to functions)", async () => {
		const file = await Bun.file(new URL("../../public/_headers", import.meta.url)).text();
		const h = edgeHeaders();
		for (const line of (file.split("\n\n")[0] as string).split("\n").slice(1)) {
			const at = line.indexOf(":");
			expect(h.get(line.slice(0, at).trim())).toBe(line.slice(at + 1).trim());
		}
		expect(h.get("content-security-policy")).toContain("default-src 'self'");
		expect(h.get("x-content-type-options")).toBe("nosniff");
	});
});

describe("loadPosts", () => {
	const assets = (body: unknown, ok = true) => ({
		fetch: async () => (ok ? Response.json(body) : new Response("nope", { status: 404 })),
	});
	const req = new Request("https://ui.codeatlas.com.br/changelog/feed.xml");
	const good = { headline: "h", lede: "l", html: "<p>x</p>" };
	test("returns the posts the build wrote, keyed by version", async () => {
		expect(await loadPosts(req, assets({ "4.6.0": good }))).toEqual({ "4.6.0": good });
	});
	test("drops an entry that is not a post and survives a missing or broken file", async () => {
		expect(await loadPosts(req, assets({ "4.6.0": good, "4.5.0": { headline: "h" } }))).toEqual({
			"4.6.0": good,
		});
		expect(await loadPosts(req, assets({}, false))).toEqual({});
		expect(
			await loadPosts(req, {
				fetch: async () => {
					throw new Error("boom");
				},
			})
		).toEqual({});
		expect(await loadPosts(req, undefined)).toEqual({});
	});
});
