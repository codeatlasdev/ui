import { afterAll, describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { runAgentsDoctor } from "../../src/cli/agents/doctor.ts";
import { runDoctor } from "../../src/cli/doctor.ts";
import { init } from "../../src/cli/init.ts";
import { project } from "../_helpers/project";
import { cleanTmp } from "../_helpers/tmp";

// #1809: a bun-catalog monorepo. The agents run from the repo root, the apps live in apps/*; init and doctor agree
// on that root and say which apps hold the kit instead of "no SvelteKit or Astro project found".
afterAll(cleanTmp);

const MONOREPO = {
	"package.json": JSON.stringify({
		name: "wi",
		private: true,
		workspaces: {
			packages: ["apps/*"],
			catalog: { "@codeatlasdev/ui": "5.0.0", "@sveltejs/kit": "^2.0.0" },
		},
	}),
	"apps/web/package.json": JSON.stringify({
		dependencies: { "@codeatlasdev/ui": "catalog:", "@sveltejs/kit": "catalog:" },
	}),
	"apps/api/package.json": JSON.stringify({ dependencies: { hono: "^4" } }),
};

describe("init and doctor at a workspace root (#1809)", () => {
	it("init --agents writes one setup at the root, and doctor --agents reports it current", () => {
		const root = project(MONOREPO, "ca-ws-");
		const lines: string[] = [];
		expect(init(root, { write: true, agents: ["omp"], log: (l) => lines.push(l) })).toBe(true);
		expect(lines.join("\n")).toContain("workspace root");
		expect(lines.join("\n")).toContain("apps/web");
		expect(lines.join("\n")).not.toContain("apps/api");
		expect(existsSync(join(root, ".omp/hooks/post/codeatlas-ui.ts"))).toBe(true);
		expect(existsSync(join(root, "apps/web/.omp"))).toBe(false);
		const doctor: string[] = [];
		expect(runAgentsDoctor(root, { log: (l) => doctor.push(l) }).code).toBe(0);
		expect(doctor.join("\n")).toMatch(/^omp\s+ok/m);
	}, 15000);

	it("without --agents, init and doctor name the apps to run them in", () => {
		const root = project(MONOREPO, "ca-ws-");
		const lines: string[] = [];
		expect(init(root, { log: (l) => lines.push(l) })).toBe(false);
		expect(lines.join("\n")).toContain("apps/web");
		const found = runDoctor(root, { log: () => {} }).findings;
		expect(found.map((f) => f.id)).toEqual(["no-framework"]);
		expect(found[0].fix).toContain("apps/web");
	});
});
