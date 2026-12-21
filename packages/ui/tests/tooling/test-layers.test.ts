import { describe, expect, it } from "bun:test";
import { join } from "node:path";
import { layerArgs, plan, splitArgs } from "../../../../scripts/test/layers.ts";

// #2156: `bun run test X.dom.test.ts` ran the whole unit suite instead of the file, and passed.
const ROOT = join(import.meta.dir, "../../../..");
const DIR = "packages/ui/src/lib/components/MasterDetail";
const runs = (...targets: string[]) =>
	plan(targets, ROOT).runs.map((r) => `${r.layer.name}: ${r.files.join(" ")}`);

describe("bun run test <what> (#2156)", () => {
	it("runs a file in its own layer, with the flags of that layer", () => {
		expect(runs(`${DIR}/MasterDetail.dom.test.ts`)).toEqual([
			`dom: ${DIR}/MasterDetail.dom.test.ts`,
		]);
		const [{ layer, files }] = plan([`${DIR}/MasterDetail.ssr.test.ts`], ROOT).runs;
		expect(layerArgs(layer, ["-t", "server"], files)).toEqual([
			"--preload",
			"./tests/_helpers/ssr-layer/preload.ts",
			"-t",
			"server",
			"./src/lib/components/MasterDetail/MasterDetail.ssr.test.ts",
		]);
	});

	it("takes a folder, part of a path, an absolute path and Windows separators", () => {
		const both = [`dom: ${DIR}/MasterDetail.dom.test.ts`, `ssr: ${DIR}/MasterDetail.ssr.test.ts`];
		expect(runs(DIR)).toEqual(both);
		expect(runs("MasterDetail/")).toEqual(both);
		expect(runs(join(ROOT, DIR))).toEqual(both);
		expect(runs(`.\\${DIR.replaceAll("/", "\\")}`)).toEqual(both);
	});

	it("runs a slow file only by its full path", () => {
		const slow = "packages/ui/tests/tooling/dom-layer-root.slow.ts";
		expect(runs(slow)).toEqual([`unit: ${slow}`]);
		expect(plan(["dom-layer-root"], ROOT).unmatched).toEqual(["dom-layer-root"]);
	});

	it("names what matches nothing: a source file, a typo", () => {
		const targets = [`${DIR}/MasterDetail.svelte`, "NoSuchThing", DIR];
		expect(plan(targets, ROOT).unmatched).toEqual(targets.slice(0, 2));
	});

	it("keeps a flag's value out of the targets", () => {
		expect(splitArgs(["Dialog", "-t", "Escape closes", "--bail=1"])).toEqual({
			flags: ["-t", "Escape closes", "--bail=1"],
			targets: ["Dialog"],
		});
	});
});
