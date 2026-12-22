import { describe, expect, it } from "bun:test";
import { refusal } from "../../../../scripts/workflow/commit-message.ts";
import { waitForIdle } from "../../../../scripts/workflow/land-flow.ts";
import { failureSummary } from "../../../../scripts/workflow/validate-report.ts";

// #2147: a gate that refuses says what broke and what to run next.
describe("commit message (#2147)", () => {
	it("accepts what the hook always accepted", () => {
		for (const ok of [
			"fix(kit): x",
			"feat!: drop v4",
			"chore: a",
			`docs: ${"a".repeat(72)}`,
			"Merge branch 'x'",
			"fixup! fix: x",
		])
			expect(refusal(ok), ok).toBeUndefined();
	});

	it("names the rule that broke", () => {
		expect(refusal(`fix(kit): ${"a".repeat(79)}`)).toContain(
			"79 characters, 7 over the limit of 72"
		);
		expect(refusal("fixes: x")).toContain('"fixes" is not a type');
		expect(refusal("fix(My Scope): x")).toContain('scope "My Scope"');
		expect(refusal("update stuff")).toContain("<type>(<scope>)?: <subject>");
		expect(refusal("")).toContain("<type>");
	});
});

describe("validate summary (#2147)", () => {
	it("ends with each failed step and the command that reruns it", () => {
		const text = failureSummary([
			{
				name: "types (package)",
				cmd: ["bun", "run", "check"],
				cwd: "packages/ui",
				output: "1 ERRORS",
			},
			{
				name: "slow unit tests",
				cmd: ["bun", "scripts/test/unit-tests.ts", "--parallel", "./a.slow.ts"],
				output:
					"\u001b[1mpackages/ui/tests/packaging/x.slow.ts:\u001b[0m\n✗ boom\npackages/ui/tests/packaging/x.slow.ts:\n",
			},
			{ name: "lint", cmd: ["bun", "run", "lint"], output: "" },
		]);
		expect(text.split("\n")).toEqual([
			"validate: 3 steps failed. Rerun only what failed:",
			"  ✗ types (package)  bun run --cwd packages/ui check",
			"  ✗ slow unit tests  bun run test packages/ui/tests/packaging/x.slow.ts",
			"  ✗ lint             bun run lint",
		]);
	});
});

describe("validate summary: which test files", () => {
	it("names the files with a failed test, from every layer, and not the ones that only logged", () => {
		const output = [
			"── unit ──",
			"packages/ui/tests/lib/kit.test.ts:",
			"a warning a passing test logs",
			"packages/ui/tests/ai/llms-budget.test.ts:",
			"error: expect(received).toBe(expected)",
			"✗ llms-full.txt > stays under the cap [0.49ms]",
			"packages/ui/tests/seo/brand.test.ts:",
			"── dom ──",
			"src/lib/components/Tabs/Tabs.dom.test.ts:",
			"(fail) Tabs > moves [3.00ms]",
		].join("\n");
		expect(failureSummary([{ name: "tests", cmd: ["bun", "run", "test"], output }])).toContain(
			"✗ tests  bun run test packages/ui/tests/ai/llms-budget.test.ts packages/ui/src/lib/components/Tabs/Tabs.dom.test.ts"
		);
	});
});

describe("a land waits for a free machine (#2147)", () => {
	const land = async (loads: number[], maxMs?: number) => {
		const log: string[] = [];
		let slept = 0;
		const load = () => loads[Math.min(slept, loads.length - 1)];
		await waitForIdle({
			load,
			cores: 12,
			sleep: async () => void slept++,
			log: (l) => log.push(l),
			maxMs,
		});
		return { slept, log };
	};

	it("starts at once when free, and as soon as the load drops", async () => {
		expect(await land([9])).toEqual({ slept: 0, log: [] });
		const r = await land([57, 30, 8]);
		expect(r.slept).toBe(2);
		expect(r.log.at(-1)).toBe("load 8.0: starting");
	});

	it("gives up after the limit and says a timing test may fail", async () => {
		const r = await land([60], 30_000);
		expect(r.slept).toBe(2);
		expect(r.log.at(-1)).toContain("starting anyway");
	});
});
