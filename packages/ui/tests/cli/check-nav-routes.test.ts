import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { navRouteFindings } from "../../src/cli/check/nav-routes.ts";
import { workerFindings } from "../../src/cli/doctor-worker.ts";

const root = mkdtempSync(join(tmpdir(), "ca-check-nav-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const put = (file: string, text: string) => {
	mkdirSync(dirname(join(root, file)), { recursive: true });
	writeFileSync(join(root, file), text);
};
put("src/routes/+page.svelte", "");
put("src/routes/orders/+page.svelte", "");
put("src/routes/reports/+page.svelte", "");
put("src/routes/login/+page.svelte", "<!-- nav-ignore: signed out -->");
put(
	"src/lib/nav.ts",
	'export const modules: NavModule[] = [\n{ items: [{ path: "/" }, { path: "/orders" },\n{ path: "/gone" }] }];\n'
);
const menu = (file: string) => navRouteFindings(root, [join(root, file)]);

describe("check nav-route (#2599)", () => {
	it("names the page without an entry and the entry without a page, at their lines", () => {
		expect(menu("src/lib/nav.ts").map((f) => `${f.source.file}:${f.source.line}`)).toEqual([
			"src/routes/reports/+page.svelte:1",
			"src/lib/nav.ts:3",
		]);
	});

	it("says nothing about an app with no menu", () => {
		expect(menu("src/routes/+page.svelte")).toEqual([]);
	});
});

describe("doctor worker-dev (#2618)", () => {
	it("warns for a worker that runs in dev and not for a guarded one", () => {
		put("src/service-worker.ts", "createAppServiceWorker({ version });");
		expect(workerFindings(root).map((f) => f.id)).toEqual(["worker-dev"]);
		put("src/service-worker.ts", "if (!import.meta.env.DEV) createAppServiceWorker({ version });");
		expect(workerFindings(root)).toEqual([]);
	});
});
