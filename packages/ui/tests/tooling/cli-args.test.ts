import { describe, expect, it } from "bun:test";
import { parseCli } from "../../../../scripts/lib/cli.ts";
import { issueNumber } from "../../../../scripts/workflow/issue-lib.ts";
import { statusLine, statusRows } from "../../../../scripts/workflow/issue-status.ts";

const spec = {
	usage: "usage: bun run demo <issue> [--dry-run]",
	options: { "dry-run": { type: "boolean" }, tag: { type: "string" } },
	args: [1, 1],
} as const;

describe("arguments of a repo command (#2169)", () => {
	it("reads flags and arguments", () => {
		expect(parseCli(spec, ["12", "--dry-run", "--tag", "v1"])).toEqual({
			flags: { "dry-run": true, tag: "v1" },
			args: ["12"],
		});
	});

	it("help wins over everything else, a missing argument included", () => {
		for (const argv of [["--help"], ["-h"], ["12", "--nope", "--help"]])
			expect(parseCli(spec, argv)).toEqual({ help: true });
	});

	it("names what is wrong: an unknown option, a missing value, too few or too many arguments", () => {
		const error = (argv: string[]) => (parseCli(spec, argv) as { error: string }).error;
		expect(error(["12", "--dry"])).toBe("Unknown option '--dry'");
		expect(error(["12", "--tag"])).toContain("--tag");
		expect(error([])).toBe("missing argument");
		expect(error(["12", "13"])).toBe('unexpected argument "13"');
	});
});

const row = (number: number, extra: object = {}) => ({
	number,
	title: `Issue ${number}`,
	state: "OPEN",
	labels: [{ name: "bug" }],
	assignees: [],
	...extra,
});

describe("issue:status (#2169)", () => {
	const rows = statusRows(
		[
			row(21, {
				labels: [{ name: "bug" }, { name: "in progress" }],
				assignees: [{ login: "ana" }],
			}),
			row(2),
		],
		[
			{ path: "/w/2-x", branch: "feat/2-x" },
			{ path: "/w/210-y", branch: "fix/210-y" },
		],
		"in progress"
	);

	it("sorts, says who is on it and finds the worktree of that issue only", () => {
		expect(rows).toEqual([
			{
				number: 2,
				title: "Issue 2",
				labels: ["bug"],
				assignees: [],
				inProgress: false,
				worktree: "/w/2-x",
			},
			{ number: 21, title: "Issue 21", labels: ["bug"], assignees: ["ana"], inProgress: true },
		]);
		expect(statusLine(rows[1])).toBe("#21   [in progress @ana] Issue 21");
	});

	it("takes an issue number with or without #, and nothing else", () => {
		expect(["12", "#12", "12a", "--help", ""].map(issueNumber)).toEqual([
			"12",
			"12",
			undefined,
			undefined,
			undefined,
		]);
	});
});
