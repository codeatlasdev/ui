import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { caServiceWorkerPlugin } from "../../src/lib/integrations/vite.js";

/** #1110: a worker that skips waiting on every install swaps code under an open session. */
let root = "";
let warn: ReturnType<typeof spyOn>;

beforeEach(() => {
	root = mkdtempSync(join(tmpdir(), "ca-sw-plugin-"));
	warn = spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
	warn.mockRestore();
	rmSync(root, { recursive: true, force: true });
});

function build(files: Record<string, string>) {
	for (const [name, source] of Object.entries(files)) {
		const path = join(root, name);
		mkdirSync(join(path, ".."), { recursive: true });
		writeFileSync(path, source);
	}
	const plugin = caServiceWorkerPlugin({ root });
	(plugin.buildStart as () => void)();
	return warn.mock.calls.map((c: unknown[]) => String(c[0]));
}

describe("caServiceWorkerPlugin (#1110)", () => {
	it("warns when a Kit 2 worker calls skipWaiting itself", () => {
		const out = build({
			"src/service-worker.ts": "sw.addEventListener('install', () => sw.skipWaiting());",
		});
		expect(out).toHaveLength(1);
		expect(out[0]).toContain("src/service-worker.ts");
		expect(out[0]).toContain("createAppServiceWorker");
	});

	it("warns for a Kit 3 worker too", () => {
		const out = build({ "src/service-worker/index.ts": "self.skipWaiting();" });
		expect(out[0]).toContain("src/service-worker/index.ts");
	});

	it("stays quiet for a worker built on createAppServiceWorker", () => {
		const out = build({
			"src/service-worker.ts":
				"import { createAppServiceWorker } from '@codeatlasdev/ui/offline/worker';\ncreateAppServiceWorker({ version });",
		});
		expect(out).toEqual([]);
	});

	it("stays quiet for an app with no worker, or a worker that never skips waiting", () => {
		expect(build({})).toEqual([]);
		expect(build({ "src/service-worker.js": "addEventListener('fetch', () => {});" })).toEqual([]);
	});
});
