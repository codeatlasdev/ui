import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { checkNavRoutes } from "../../src/lib/testing/nav-routes.js";

const root = mkdtempSync(join(tmpdir(), "ca-nav-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
for (const file of [
	"+page.svelte",
	"(app)/orders/+page.svelte",
	"(app)/orders/[id]/+page.svelte",
	"reports/+page.svelte",
	"old/+page.ts",
	"[...rest]/+page.svelte",
	"p/[id]/+page.svelte",
]) {
	mkdirSync(dirname(join(root, file)), { recursive: true });
	writeFileSync(join(root, file), "");
}

describe("checkNavRoutes (#2599)", () => {
	it("names the page without an entry and the entry without a page", () => {
		const nav = [
			{
				basePath: "/",
				items: [{ path: "/" }, { items: [{ path: "/orders" }, { path: "/gone" }] }],
			},
		];
		const problems = checkNavRoutes(nav, root, { ignore: ["/p/[id]"] });
		expect(problems).toHaveLength(2);
		expect(problems[0]).toContain("reports/+page.svelte has no menu entry");
		expect(problems[1]).toContain('"/gone" has no page');
	});

	it("passes when they agree, with a child under its parent's entry", () => {
		const nav = {
			modules: [{ items: [{ path: "/" }, { path: "/orders" }, { path: "/reports" }] }],
		};
		expect(checkNavRoutes(nav, root, { ignore: ["/p/:id"] })).toEqual([]);
	});
});
