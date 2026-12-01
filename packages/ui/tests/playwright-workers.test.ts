import { expect, it } from "bun:test";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { cpuCap } from "../../../scripts/cpu-cap";

// #539: `workers: process.env.CI ? "100%" : "25%"` gave 12 Chromium workers to every shell that
// exports CI=true (agent shells do), on a machine other projects share: random 30s timeouts on a
// different route per run. Every core is for GitHub's 4 vCPU runners only.
const config = join(import.meta.dir, "../../../site/playwright.config.ts");
// The config reads the environment when it is evaluated: each case sets it, evaluates a fresh copy and restores it.
// In process, not a spawned `bun -e` per case: three spawns importing the config ran past the 5 s default under
// the land gate's load (#1602).
const KEYS = ["CI", "CA_CPU_CAP", "GITHUB_ACTIONS", "E2E_WORKERS", "CA_TEST_RUN"] as const;
let fresh = 0;
const workers = async (env: Partial<Record<(typeof KEYS)[number], string>>) => {
	const saved = KEYS.map((k) => [k, process.env[k]] as const);
	for (const k of KEYS) delete process.env[k];
	Object.assign(process.env, env);
	try {
		return String((await import(`${config}?fresh=${++fresh}`)).default.workers);
	} finally {
		for (const [k, v] of saved) {
			if (v === undefined) delete process.env[k];
			else process.env[k] = v;
		}
	}
};

it("a CI=true shell on a developer machine gets the tooling's worker cap, not every core", async () => {
	expect(await workers({ CI: "true" })).toBe(String(cpuCap({}, availableParallelism())));
	expect(await workers({ CI: "true", CA_CPU_CAP: "2" })).toBe("2");
});

it("GitHub Actions gets every core", async () => {
	expect(await workers({ CI: "true", GITHUB_ACTIONS: "true" })).toBe("100%");
});
