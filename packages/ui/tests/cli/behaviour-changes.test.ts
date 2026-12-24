import { describe, expect, it } from "bun:test";
import { afterAll } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildReleaseFile } from "../../scripts/changelog-markdown.ts";
import {
	behaviourBetween,
	behaviourText,
	parseVersion,
	placesOf,
} from "../../src/cli/behaviour-changes.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

// #2836: 5.0 -> 5.2 changes behaviour and the upgrade tools only spoke in majors.
const releases = buildReleaseFile().behaviour;

describe("behaviour changes between minors (#2836)", () => {
	it("lists 5.0.0 -> 5.2.0 with what to do, under 3,000 characters", () => {
		const changes = behaviourBetween(releases, { from: "5.0.0", to: "5.2.0" });
		const answer = behaviourText(changes, { from: "5.0.0", to: "5.2.0" });
		for (const about of [
			/ca-panel-open/,
			/isLoading/,
			/secondary/,
			/PageShell/,
			/[Ff]ield/,
			/RadioGroup/,
			/closeThenGoto/,
			/KpiGrid/,
			/MoneyInput/,
			/calm/,
		])
			expect(answer).toMatch(about);
		expect(answer.length).toBeLessThan(3000);
	});

	it("leaves out what the range does not cross, and says so when it is empty", () => {
		expect(behaviourBetween(releases, { from: "5.2.0", to: "5.2.0" })).toEqual([]);
		expect(behaviourBetween(releases, { from: "5.2", to: "5" })).toEqual([]);
		expect(behaviourText([], { from: "5.2.0", to: "5.2.0" })).toContain("/changelog/");
		expect(parseVersion("latest")).toBeUndefined();
	});

	it("points at the file and line a change is about", () => {
		const cwd = tmpDir("ca-behaviour-");
		const file = join(cwd, "a.svelte");
		writeFileSync(file, "<p/>\n<DataTable isLoading={busy} />\n<TableX isLoadingX />\n");
		const changes = behaviourBetween(releases, { from: "5.1.0", to: "5.2.0" });
		const places = placesOf(changes, [file], cwd);
		expect([...places.values()].flat()).toContain("a.svelte:2");
		expect([...places.values()].flat()).not.toContain("a.svelte:3");
	});
});
