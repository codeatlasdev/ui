import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";
import { cpuCap } from "../../scripts/cpu-cap.ts";
import TimingReporter from "./tests/timing-reporter.ts";

// Vitest runs only the server-render tests (`*.ssr.test.ts`, `bun run test:ssr`): components rendered through
// `svelte/server` in Node, to prove nothing leaks between requests. No browser: 5.x runs no Playwright (#1769).
export default defineConfig({
	plugins: [svelte()],
	test: {
		expect: { requireAssertions: true },
		// Locally: the tooling's worker cap (scripts/cpu-cap.ts). CI keeps the default.
		maxWorkers: process.env.CI ? undefined : cpuCap(),
		reporters: ["default", new TimingReporter()],
		name: "ssr",
		environment: "node",
		include: ["src/**/*.ssr.test.ts"],
	},
});
