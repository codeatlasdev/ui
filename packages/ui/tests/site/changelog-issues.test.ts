import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
	byGroup,
	groupOfIssue,
	ISSUE_GROUPS,
	perWeek,
	type ReleaseIssue,
	type ReleaseIssues,
	weekOf,
} from "../../../../site/src/lib/changelog/issues.ts";

const issue = (
	n: number,
	closed: string,
	kind: ReleaseIssue["kind"],
	group: ReleaseIssue["group"] = "components"
) => ({
	n,
	title: `issue ${n}`,
	kind,
	group,
	closed,
});

describe("changelog issues", () => {
	test("a week starts on Monday, in UTC", () => {
		expect(weekOf("2026-11-09")).toBe("2026-11-09"); // Monday
		expect(weekOf("2026-11-15")).toBe("2026-11-09"); // Sunday of the same week
		expect(weekOf("2026-11-16")).toBe("2026-11-16");
	});

	test("a quiet week is a zero in the chart, not a missing bar", () => {
		const weeks = perWeek([
			issue(1, "2026-11-02", "bug"),
			issue(2, "2026-11-20", "feature"),
			issue(3, "2026-11-21", "feature"),
		]);
		expect(weeks.map((w) => w.week)).toEqual(["2026-11-02", "2026-11-09", "2026-11-16"]);
		expect(weeks[1]).toEqual({ week: "2026-11-09", bug: 0, feature: 0, docs: 0 });
		expect(weeks[2]?.feature).toBe(2);
	});

	test("a specific area wins over the generic components label", () => {
		expect(groupOfIssue(["enhancement", "area:components", "area:a11y"])).toBe("a11y");
		expect(groupOfIssue(["bug", "track:kit"])).toBe("components");
		expect(groupOfIssue(["bug", "tests"])).toBe("tooling");
		expect(groupOfIssue(["bug"])).toBe("other");
	});

	test("groups come in display order, empty ones left out", () => {
		const groups = byGroup([
			issue(1, "2026-11-02", "bug", "tooling"),
			issue(2, "2026-11-02", "bug", "a11y"),
		]);
		expect(groups.map((g) => g.id)).toEqual(["a11y", "tooling"]);
	});

	// The generated files are what the page draws: every issue sits in a known group and is counted once.
	const dir = join(import.meta.dir, "../../../../site/src/data/changelog-issues");
	for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
		test(`${file}: every issue once, in a known group, inside the range`, () => {
			const data = JSON.parse(readFileSync(join(dir, file), "utf8")) as ReleaseIssues;
			const ids = new Set<string>(ISSUE_GROUPS.map((g) => g.id));
			expect(new Set(data.issues.map((i) => i.n)).size).toBe(data.issues.length);
			for (const i of data.issues) {
				expect(ids.has(i.group), `#${i.n} group ${i.group}`).toBe(true);
				expect(
					i.closed >= data.since.slice(0, 10) && i.closed <= data.until,
					`#${i.n} closed ${i.closed}`
				).toBe(true);
			}
			const weeks = perWeek(data.issues);
			expect(weeks.reduce((s, w) => s + w.bug + w.feature + w.docs, 0)).toBe(data.issues.length);
		});
	}
});
