import { describe, expect, it } from "bun:test";
import { fetchOpenIssues, renderTriage } from "../../../../scripts/workflow/triage-report.ts";

const node = (number: number, extra = {}) => ({
	number,
	title: `t${number}`,
	body: "body",
	labels: { nodes: [{ name: "bug" }] },
	comments: { nodes: [{ author: { login: "a" }, body: "one\ntwo" }] },
	closedByPullRequestsReferences: { nodes: [{ number: 9, state: "OPEN" }] },
	...extra,
});

describe("issue:triage", () => {
	it("reads every page, one request for each", async () => {
		const asked: (string | undefined)[] = [];
		const all = await fetchOpenIssues(async (after) => {
			asked.push(after);
			return after
				? { nodes: [node(1)], pageInfo: { hasNextPage: false, endCursor: "b" } }
				: { nodes: [node(2)], pageInfo: { hasNextPage: true, endCursor: "a" } };
		});
		expect(asked).toEqual([undefined, "a"]);
		expect(all.map((i) => i.number)).toEqual([1, 2]);
	});

	it("names the linked PRs and only the commits that close the issue", () => {
		const out = renderTriage(
			[node(7)],
			["abc fix: x\nCloses #7", "def fix: y (#7) (#8)", "eee chore: see (#7)", "fff Closes #70"],
			["bug"]
		);
		expect(out).toContain("linked PRs: #9 OPEN");
		expect(out).toContain("commits on main: abc fix: x | def fix: y (#7) (#8)\n");
		expect(out).toContain("> @a: one\n> two");
	});
});
