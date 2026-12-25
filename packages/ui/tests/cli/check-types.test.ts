import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HOOKS } from "../../src/cli/agents/hooks.ts";
import { addTypeErrors, HOOK_TYPES_TIMEOUT_MS, ours } from "../../src/cli/check/type-check.ts";
import type { CheckResult } from "../../src/cli/check/types.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

// #2473: the name check passed `resource.refresh()`, and the agent reported done.
const diagnostic = (filename: string, message: string, type = "ERROR") =>
	`17 ${JSON.stringify({ type, filename, start: { line: 19, character: 16 }, message })}`;
const output = [
	"16 START",
	diagnostic(
		"src/routes/+page.svelte",
		"Property 'refresh' does not exist on type 'Resource<Order[]>'."
	),
	diagnostic("src/routes/+page.svelte", "unused", "WARNING"),
	diagnostic("src/other.ts", "nope"),
	"18 COMPLETED 10 FILES 2 ERRORS",
].join("\n");
const result = (): CheckResult => ({
	files: ["src/routes/+page.svelte"],
	findings: [],
	errors: [],
});

describe("check --types (#2473)", () => {
	it("keeps the errors of the checked files and counts the rest in one line", () => {
		const r = result();
		const { notes } = addTypeErrors("/app", r, () => output);
		expect(r.findings.map((f) => [f.rule, f.source.line, f.measured])).toEqual([
			["type-error", 20, "Property 'refresh' does not exist on type 'Resource<Order[]>'."],
		]);
		expect(notes).toEqual(["1 type error in other files, not listed"]);
	});

	it("gives up before the agent ends the hook, so the other findings still arrive", () => {
		const entry = HOOKS.claude.entry("x", "stop") as { timeout: number };
		// What is left is for starting the CLI and for the check itself.
		expect(HOOK_TYPES_TIMEOUT_MS).toBeLessThanOrEqual(entry.timeout * 1000 - 15_000);
		let asked = 0;
		const slow = (_: string, ms: number) => void (asked = ms);
		const { notes } = addTypeErrors("/app", result(), slow, HOOK_TYPES_TIMEOUT_MS);
		expect(asked).toBe(HOOK_TYPES_TIMEOUT_MS);
		expect(notes).toEqual([
			`types not checked: svelte-check took over ${HOOK_TYPES_TIMEOUT_MS / 1000} s`,
		]);
	});

	it("says it did not check, and never passes a run that did not finish", () => {
		expect(addTypeErrors("/nowhere", result()).notes[0]).toContain("svelte-check is not installed");
		expect(addTypeErrors("/app", result(), () => undefined).notes[0]).toContain("took over");
		expect(addTypeErrors("/app", result(), () => "crash").notes[0]).toContain("did not finish");
	});

	// `/tmp/node_modules/svelte-check` ran for a project in `/tmp/app`: anybody can write there.
	it("runs no svelte-check from outside the repository", () => {
		const outer = tmpDir("ca-types-");
		const bin = join(outer, "node_modules/svelte-check/bin");
		mkdirSync(bin, { recursive: true });
		writeFileSync(
			join(bin, "svelte-check"),
			"require('fs').writeFileSync(process.env.CA_RAN, '1')"
		);
		const app = join(outer, "app");
		mkdirSync(join(app, ".git"), { recursive: true });
		expect(addTypeErrors(app, result()).notes[0]).toContain("svelte-check is not installed");
	});

	it.skipIf(!process.getuid)("runs no svelte-check another user of the machine left there", () => {
		const app = tmpDir("ca-types-owner-");
		const bin = join(app, "node_modules/svelte-check/bin");
		mkdirSync(bin, { recursive: true });
		mkdirSync(join(app, ".git"));
		writeFileSync(join(bin, "svelte-check"), "console.log('1 COMPLETED')");
		expect(addTypeErrors(app, result()).notes).toEqual([]);
		const me = process.getuid?.() ?? 0;
		const run = (theirs: number, project: number) =>
			ours("bin", "app", (path) => (path === "bin" ? theirs : project));
		expect([run(me + 1, me), run(me, me + 1), run(0, me), run(me + 1, me + 1)]).toEqual([
			false,
			true,
			true,
			true,
		]);
	});
});
