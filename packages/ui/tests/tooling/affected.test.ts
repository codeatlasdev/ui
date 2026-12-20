import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { plan, TASKS } from "../../../../scripts/workflow/affected.ts";

// scripts/workflow/affected.ts answers atlas_affected (atlas.yaml `affected.command`). Atlas rejects an answer whose `tasks`
// names no action label, so an agent asking "what does this change affect?" would get an error instead of a plan.
const yaml = readFileSync(join(import.meta.dir, "../../../../atlas.yaml"), "utf8");
const labels = new Set([...yaml.matchAll(/^\s+label: (.+)$/gm)].map((m) => m[1].trim()));

describe("atlas_affected plugin", () => {
	it("every task it can name is an action label of atlas.yaml", () => {
		for (const task of Object.values(TASKS)) expect(labels.has(task), task).toBe(true);
	});

	it("a component change reaches the DOM tests next to it and the package build", () => {
		const p = plan(["packages/ui/src/lib/components/Avatar/Avatar.svelte"]);
		expect(p.tests).toEqual(["packages/ui/src/lib/components/Avatar/Avatar.dom.test.ts"]);
		expect(p.tasks).toContain(TASKS.dom);
		expect(p.builds.some((b) => b.startsWith("packages/ui"))).toBe(true);
	});

	it("a site change builds the site and names no component test", () => {
		const p = plan(["site/src/pages/index.astro"]);
		expect(p.tests).toEqual([]);
		expect(p.tasks).not.toContain(TASKS.dom);
		expect(p.builds).toEqual(["site (bun run --cwd site build)"]);
	});

	it("no change, no work", () => {
		expect(plan(["", "  "])).toEqual({ tasks: [], tests: [], routes: [], builds: [] });
	});
});
