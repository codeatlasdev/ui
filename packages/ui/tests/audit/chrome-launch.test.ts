import { afterAll, describe, expect, it } from "bun:test";
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { launchChrome } from "../../src/cli/cdp/launch.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

// Chrome's crash handler inherits its stderr and outlives it: with it still there the audit never ended (#2758).
describe.skipIf(process.platform === "win32")("stopping a Chrome", () => {
	it("does not wait for a process it left behind", async () => {
		const chrome = join(tmpDir("ca-chrome-"), "chrome");
		// No browser answers at that address, so the launch stops what it started and says so.
		writeFileSync(
			chrome,
			'#!/bin/sh\nsleep 4 &\necho "DevTools listening on ws://127.0.0.1:9/x" >&2\nexec sleep 60\n'
		);
		chmodSync(chrome, 0o755);
		const t0 = performance.now();
		await expect(launchChrome(chrome)).rejects.toThrow("did not start");
		expect(performance.now() - t0).toBeLessThan(3000);
	});
});
