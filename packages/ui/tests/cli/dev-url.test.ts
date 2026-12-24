import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { atlasServices, findDevUrl, resolveDevUrl, toUrl } from "../../src/cli/dev-url.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp.ts";

afterAll(cleanTmp);

// #1810: the dev URL of the app, from the atlas.yaml that runs it and the status Atlas keeps.
const YAML = `name: wi
services:
  web:
    command: cd apps/web && bun run dev
    port: 7231
  docs:
    dir: ./apps/docs
    command: bun run dev
  api:
    command: |
      cd services/api && go run .
  watcher:
    command: bun scripts/watch.ts
actions:
  web:
    command: cd elsewhere && true
`;

describe("atlasServices (#1810)", () => {
	it("reads the folder of each service from dir, cwd or a leading cd, block commands included", () => {
		expect(atlasServices(YAML)).toEqual([
			{ name: "web", dir: "apps/web" },
			{ name: "docs", dir: "apps/docs" },
			{ name: "api", dir: "services/api" },
			{ name: "watcher", dir: "" },
		]);
	});
});

describe("resolveDevUrl (#1810)", () => {
	const services = atlasServices(YAML);
	const status = { web: { state: "running", port: 7231 }, docs: { state: "failed", port: 7232 } };

	it("gives the running service of the app's folder on localhost", () => {
		expect(resolveDevUrl("/wi", "/wi/apps/web", services, status)).toEqual({
			url: "http://localhost:7231",
			service: "web",
		});
	});

	it("says the app's service is down, and how to start it", () => {
		expect(resolveDevUrl("/wi", "/wi/apps/docs", services, status)).toEqual({
			url: null,
			reason: "docs is failed: start it (atlas_up, or `atlas dev`)",
		});
	});

	it("falls back to the service that runs in a folder above the app", () => {
		const root = { watcher: { state: "running", url: "http://wi.localhost:7980" } };
		expect(resolveDevUrl("/wi", "/wi/site", services, root)).toEqual({
			url: "http://wi.localhost:7980",
			service: "watcher",
		});
	});

	it("names the services when none runs where the app is", () => {
		const r = resolveDevUrl("/wi", "/other", services, status);
		expect(r.url).toBeNull();
		expect(r).toMatchObject({ reason: expect.stringContaining("web, docs, api, watcher") });
	});
});

describe("findDevUrl (#1810)", () => {
	it("walks up to atlas.yaml and reads .logs/.tui-status.json", () => {
		const root = tmpDir("ca-devurl-");
		mkdirSync(join(root, "apps/web/src"), { recursive: true });
		writeFileSync(join(root, "atlas.yaml"), YAML);
		expect(findDevUrl(join(root, "apps/web"))).toMatchObject({
			url: null,
			reason: expect.stringContaining("atlas dev is not running"),
		});
		mkdirSync(join(root, ".logs"));
		writeFileSync(
			join(root, ".logs/.tui-status.json"),
			JSON.stringify({ services: { web: { state: "running", port: 7231 } } })
		);
		expect(findDevUrl(join(root, "apps/web"))).toEqual({
			url: "http://localhost:7231",
			service: "web",
		});
	});

	it("says so outside an Atlas project", () => {
		expect(findDevUrl(tmpDir("ca-devurl-none-"))).toMatchObject({
			url: null,
			reason: expect.stringContaining("not an Atlas project"),
		});
	});
});

describe("toUrl (#2797)", () => {
	it("reads an address typed without a scheme: http for a local host, https otherwise", () => {
		expect(toUrl("localhost:5173/orders")).toBe("http://localhost:5173/orders");
		expect(toUrl("127.0.0.1:5173")).toBe("http://127.0.0.1:5173");
		expect(toUrl(":5173/x")).toBe("http://localhost:5173/x");
		expect(toUrl("192.168.0.4:3000")).toBe("http://192.168.0.4:3000");
		expect(toUrl("example.com/x")).toBe("https://example.com/x");
		expect(toUrl("HTTP://a.test/b")).toBe("HTTP://a.test/b");
	});

	it("leaves a route alone", () => {
		for (const route of ["/orders", "orders", "orders/1", "/a.b/c", "sitemap.xml", "index.html"])
			expect([route, toUrl(route)]).toEqual([route, null]);
	});
});
