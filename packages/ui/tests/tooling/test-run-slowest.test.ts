import { afterAll, describe, expect, it } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

// A budgeted run that goes over prints the slowest test files. The only writer of those timings was Vitest's
// reporter, so after #1921 the list was always empty (#1925): scripts/test/unit-tests.ts now records what `bun test`
// measured, and only the files this run touched, not the repo's balancing file.
const ROOT = join(import.meta.dir, "../../../..");
afterAll(cleanTmp);

describe("test-run slowest files", () => {
	it("lists the files a bun test run measured, and only those", () => {
		const env: Record<string, string> = {};
		for (const [k, v] of Object.entries(process.env))
			if (v !== undefined && !k.startsWith("CA_TEST_")) env[k] = v;
		const dir = tmpDir("ca-slowest-");
		const file = join(dir, "probe.test.ts");
		writeFileSync(
			file,
			`import { expect, it } from "bun:test";\nit("ok", () => expect(1).toBe(1));\n`
		);
		env.CA_TEST_SLOWEST = "1";
		const r = Bun.spawnSync(
			[
				process.execPath,
				"scripts/test/test-run.ts",
				"bun",
				"scripts/test/unit-tests.ts",
				"--timings=.bun-test-timings.json",
				file,
			],
			{ cwd: ROOT, env }
		);
		const err = r.stderr.toString();
		expect(r.exitCode).toBe(0);
		expect(err).toContain("slowest test files");
		expect(err).toContain("probe.test.ts");
		// the repo's balancing file lists every unit file; none of them ran here
		expect(err).not.toContain("tests/skills.test.ts");
	});
});
