import { describe, expect, it } from "bun:test";
import {
	byRule,
	countSeverity,
	distinctFindings,
	matchesDefect,
	runScore,
	scoreReview,
	statesFound,
	unmatchedDefects,
} from "../../../../tools/skill-eval/score.ts";
import type { Defect } from "../../../../tools/skill-eval/types.ts";
import { finding, review } from "./skill-eval-fixtures.ts";

// #1587: the harness scores a run from detector output, never from a model's opinion. These are the rules
// of that scoring; the answer key of a review task is only as good as its matching.

describe("distinct findings", () => {
	it("counts one defect once across widths and schemes", () => {
		const a = finding({ source: "audit", where: "/orders", rule: "tight-stack", selector: "#a" });
		const rows = [
			a,
			{ ...a, viewport: 390, scheme: "dark" },
			{ ...a, viewport: 1280 },
			{ ...a, selector: "#b" },
		];
		expect(distinctFindings(rows)).toHaveLength(2);
	});

	it("counts the elements of a visit, not the random ids they get on every load", () => {
		const input = (id: string, viewport: number, scheme: string) =>
			finding({
				rule: "target-size-coarse",
				severity: "warn",
				source: "audit",
				where: "/orders",
				selector: `#tf-${id}`,
				viewport,
				scheme,
			});
		// Two inputs per visit, each visit renders them with new ids: still two inputs.
		const rows = [
			input("k3j2h1a", 390, "light"),
			input("p0o9i8u", 390, "light"),
			input("z9x8c7v", 390, "dark"),
			input("q1w2e3r", 390, "dark"),
			input("m5n6b7v", 1280, "light"),
			input("l4k5j6h", 1280, "light"),
		];
		expect(distinctFindings(rows)).toHaveLength(2);
	});

	it("keeps two findings of one rule at two lines of a file", () => {
		const rows = [finding({ line: 3 }), finding({ line: 9 })];
		expect(distinctFindings(rows)).toHaveLength(2);
		expect(distinctFindings([...rows, finding({ line: 9 })])).toHaveLength(2);
	});

	it("counts errors and warns, and groups by rule", () => {
		const rows = [
			finding(),
			finding({ line: 2 }),
			finding({ rule: "line-length", severity: "warn", source: "audit", where: "/" }),
		];
		expect(countSeverity(rows)).toEqual({ errors: 2, warns: 1 });
		expect(byRule(rows)).toEqual({
			"literal-color": { error: 2, warn: 0 },
			"line-length": { error: 0, warn: 1 },
		});
	});
});

describe("answer key matching", () => {
	const defect: Defect = {
		id: "d1",
		rule: "literal-color",
		description: "hex",
		file: "src/routes/+page.svelte",
		contains: "#e5484d",
	};

	it("needs the rule, and the file, route and text when the defect names them", () => {
		expect(matchesDefect(defect, finding())).toBe(true);
		expect(matchesDefect(defect, finding({ rule: "literal-size" }))).toBe(false);
		expect(matchesDefect(defect, finding({ where: "src/lib/Other.svelte" }))).toBe(false);
		expect(matchesDefect(defect, finding({ measured: "#000" }))).toBe(false);
		const rendered: Defect = { id: "d2", rule: "tight-stack", description: "", route: "/orders" };
		expect(
			matchesDefect(rendered, finding({ rule: "tight-stack", source: "audit", where: "/orders" }))
		).toBe(true);
		expect(
			matchesDefect(rendered, finding({ rule: "tight-stack", source: "audit", where: "/" }))
		).toBe(false);
	});

	it("accepts a file given as a suffix of the finding's path", () => {
		const d: Defect = { id: "d", rule: "literal-color", description: "", file: "+page.svelte" };
		expect(matchesDefect(d, finding())).toBe(true);
	});

	it("names the defects the seeded screen does not show (a bad key)", () => {
		const key: Defect[] = [defect, { id: "ghost", rule: "tight-stack", description: "" }];
		expect(unmatchedDefects(key, [finding()])).toEqual(["ghost"]);
	});
});

describe("review score", () => {
	const key: Defect[] = [
		{ id: "color", rule: "literal-color", description: "", contains: "#e5484d" },
		{ id: "size", rule: "literal-size", description: "" },
		{ id: "inline", rule: "inline-style", description: "" },
		{ id: "prop", rule: "unknown-prop", description: "" },
	];
	const seeded = [
		finding({ line: 3 }),
		finding({ rule: "literal-size", line: 5, measured: "13px" }),
		finding({ rule: "inline-style", line: 7, measured: "style" }),
		finding({ rule: "unknown-prop", line: 9, measured: "kind" }),
	];

	it("counts a defect fixed when no finding matches it after the run", () => {
		const after = [seeded[1], seeded[3]];
		const r = scoreReview(key, seeded, after);
		expect(r.fixed).toEqual(["color", "inline"]);
		expect(r.remaining).toEqual(["size", "prop"]);
		expect(r.recall).toBe(0.5);
		expect(r.total).toBe(4);
	});

	it("counts what the run added, not what the seed already had", () => {
		const extra = [
			...seeded,
			finding({ rule: "target-size", source: "audit", where: "/", selector: "button" }),
			finding({ rule: "line-length", severity: "warn", source: "audit", where: "/" }),
		];
		const r = scoreReview(key, seeded, extra);
		expect(r.introduced.map((f) => f.rule).sort()).toEqual(["line-length", "target-size"]);
		expect(r.introducedErrors).toBe(1);
		expect(r.introducedWarns).toBe(1);
	});

	it("does not call a moved line a new defect", () => {
		const moved = seeded.map((f) => ({ ...f, line: (f.line ?? 0) + 4 }));
		expect(scoreReview(key, seeded, moved).introduced).toEqual([]);
	});

	it("does not call a restructured screen's own findings new, only the surplus", () => {
		const audit = (selector: string) =>
			finding({
				rule: "target-size-coarse",
				severity: "warn",
				source: "audit",
				where: "/",
				selector,
			});
		const seededA = [audit("div > button:nth-of-type(1)"), audit("div > button:nth-of-type(2)")];
		const rebuilt = [audit("main > a"), audit("main > button"), audit("main > form > button")];
		const r = scoreReview([], seededA, rebuilt);
		expect(r.introduced).toHaveLength(1);
		expect(r.introducedWarns).toBe(1);
	});

	it("is a full score for a seeded screen fixed with nothing added", () => {
		const r = scoreReview(key, seeded, []);
		expect(r.recall).toBe(1);
		expect(r.remaining).toEqual([]);
	});
});

describe("run score", () => {
	it("is the worst for a screen that did not render", () => {
		expect(runScore({ rendered: false, errors: 0, warns: 0 })).toBe(0);
	});

	it("starts a build at 100 and falls with findings, an error weighing five warns, never reaching 0", () => {
		expect(runScore({ rendered: true, errors: 0, warns: 0 })).toBe(100);
		expect(runScore({ rendered: true, errors: 2, warns: 3 })).toBe(60.61);
		const few = runScore({ rendered: true, errors: 23, warns: 0 });
		const many = runScore({ rendered: true, errors: 69, warns: 0 });
		expect(few).toBeGreaterThan(many);
		expect(many).toBeGreaterThan(0);
	});

	it("scores a review by recall, discounted by what it introduced", () => {
		const r = review({ recall: 0.75, introducedErrors: 1, introducedWarns: 2 });
		expect(runScore({ rendered: true, errors: 5, warns: 5, review: r })).toBe(55.56);
		expect(runScore({ rendered: true, errors: 5, warns: 5, review: review({ recall: 1 }) })).toBe(
			100
		);
	});
});

describe("states found", () => {
	it("looks for each required state in the source", () => {
		const src = `<Boundary><Skeleton/></Boundary>{#if rows.length === 0}<EmptyState title="x"/>{/if}`;
		expect(statesFound({ states: ["loading", "empty", "error"] }, src)).toEqual([
			"loading",
			"empty",
		]);
	});
});
