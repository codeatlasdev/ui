import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { plan, TASKS } from "../../../scripts/affected";

// scripts/affected.ts answers atlas_affected (atlas.yaml `affected.command`). Atlas rejects an answer whose `tasks`
// names no action label, so an agent asking "what does this change affect?" would get an error instead of a plan.
const yaml = readFileSync(join(import.meta.dir, "../../../atlas.yaml"), "utf8");
const labels = new Set([...yaml.matchAll(/^\s+label: (.+)$/gm)].map((m) => m[1].trim()));

describe("atlas_affected plugin", () => {
	it("every task it can name is an action label of atlas.yaml", () => {
		for (const task of Object.values(TASKS)) expect(labels.has(task), task).toBe(true);
	});

	it("a component change reaches its own tests and the docs routes that render it", () => {
		const p = plan(["packages/ui/src/lib/components/Avatar/Avatar.svelte"]);
		expect(p.tests).toContain("packages/ui/src/lib/components/Avatar/Avatar.svelte.test.ts");
		expect(p.routes).toContain("/docs/display/avatar/");
		expect(p.builds.some((b) => b.startsWith("packages/ui"))).toBe(true);
		// Walks the real import graph: 0.5 s alone, up to 11 s inside `validate` beside the type checks.
	}, 15000);

	it("a scripts-only manifest change widens nothing, as in the land gate", () => {
		const pkg = (scripts: Record<string, string>) =>
			JSON.stringify({ name: "@codeatlasdev/ui", scripts, dependencies: { esm: "1.0.0" } });
		const read = {
			before: () => pkg({ "build:watch": "svelte-package -w" }),
			after: () => pkg({ "build:watch": "svelte-package -w --preserve-output" }),
		};
		const p = plan(["packages/ui/package.json"], read);
		expect(p.tests).toEqual([]);
		expect(p.routes).toEqual([]);
		const deps = plan(["packages/ui/package.json"], {
			...read,
			after: () => pkg({}).replace("1.0.0", "2.0.0"),
		});
		expect(deps.tests).toEqual(["every component test (a shared file changed)"]);
	}, 15000);

	it("no change, no work", () => {
		expect(plan(["", "  "])).toEqual({ tasks: [], tests: [], routes: [], builds: [] });
	});
});
