import { describe, expect, it } from "bun:test";
import { verdict } from "../../src/cli/check/verdict.ts";
import { LATER_RULES } from "../../src/cli/later-rules.ts";

const run = (...rules: string[]) =>
	({ files: [], errors: [], findings: rules.map((rule) => ({ rule })) }) as unknown as Parameters<
		typeof verdict
	>[0];
const [newer] = LATER_RULES;

describe("how a check ends", () => {
	it("fails on a rule the app already had, and lists a newer one until --strict", () => {
		expect(verdict(run("unknown-prop"), {}).code).toBe(2);
		const spared = verdict(run(newer), {});
		expect(spared.code).toBe(0);
		expect(spared.notes[0]).toContain("--strict");
		expect(verdict(run(newer), { strict: true }).code).toBe(2);
		expect(verdict(run(newer, "unknown-prop"), {}).code).toBe(2);
	});

	it("says that a pass did not look at types, unless it did", () => {
		expect(verdict(run(), {}).notes).toEqual(["types not checked: add --types"]);
		expect(verdict(run(), { types: true }).notes).toEqual([]);
		expect(verdict(run("unknown-prop"), {}).notes).toEqual([]);
	});

	it("is incomplete when a file could not be read", () => {
		const result = { ...run(), errors: [{ file: "a.svelte", message: "does not parse" }] };
		expect(verdict(result as never, {}).code).toBe(1);
	});
});
