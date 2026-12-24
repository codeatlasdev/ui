import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { REFERENCES } from "../../../../site/src/data/evidence/references.ts";
import { TOKEN_CHECKS } from "../../scripts/lint-tokens.ts";
import {
	buildRules,
	checkRules,
	rulesMarkdown,
	strengthsBackedBy,
} from "../../scripts/manifest/rules.ts";
import { mdxToMarkdown } from "../../scripts/mdx-to-markdown.ts";
import { CLI_DETECTORS } from "../../src/cli/audit/loading.ts";
import { GUARD_RULES } from "../../src/cli/ui-guard.ts";
import { getRule, rules, TOPICS } from "../../src/lib/rules/all.ts";
import { explain, findingFrom, rules as measured } from "../../src/lib/rules/index.ts";
import { sourceRules } from "../../src/lib/rules/source.ts";
import type { Rule } from "../../src/lib/rules/types.ts";
import { ALIVE_MEASURES } from "../../src/lib/testing/alive.ts";
import { AUDIT_DETECTORS } from "../../src/lib/testing/audit-detectors.ts";
import { RUNTIME_DETECTORS } from "../../src/lib/testing/audit-runtime.ts";
import { DETECTORS } from "../../src/lib/testing/detectors.ts";
import { CRAFT_DETECTORS } from "../../src/lib/testing/detectors/craft.ts";
import { OPT_IN_DETECTORS } from "../../src/lib/testing/detectors/opt-in.ts";
import { PAGE_DETECTORS } from "../../src/lib/testing/detectors/page.ts";
import { built, DIST } from "../_helpers/dist.ts";

// The registry is the one place a rule's check, reason and fix are written (ADR 0004). These tests keep
// it complete (a detector or a lint rule cannot land without its entry) and honest (a rule cites only
// sources that were read, and claims no more than their kind backs).
const ROOT = join(import.meta.dir, "../../../..");
const detectors = [
	...new Set([
		...DETECTORS,
		...PAGE_DETECTORS,
		...CRAFT_DETECTORS,
		...OPT_IN_DETECTORS,
		...ALIVE_MEASURES,
		...AUDIT_DETECTORS,
		...RUNTIME_DETECTORS,
		...CLI_DETECTORS,
	]),
];
// ast-grep rules that encode a design rule carry `metadata: { registry: true }`; the repo's own test conventions do not.
const AST_DIR = join(ROOT, "scripts/lint/ast-grep/rules");
const registryAstRule = (yaml: unknown): string[] => {
	if (!yaml || typeof yaml !== "object" || !("id" in yaml) || typeof yaml.id !== "string")
		return [];
	const meta = "metadata" in yaml ? yaml.metadata : undefined;
	return meta && typeof meta === "object" && "registry" in meta && meta.registry === true
		? [yaml.id]
		: [];
};
const astRules = [...new Bun.Glob("*.yml").scanSync(AST_DIR)].flatMap((f) =>
	registryAstRule(Bun.YAML.parse(readFileSync(join(AST_DIR, f), "utf8")))
);
const lints = [
	...TOKEN_CHECKS.map((r) => `tokens/${r}`),
	...GUARD_RULES.map((r) => `guard/${r}`),
	...astRules.map((r) => `ast/${r}`),
];
const checks = { detectors, lints };

describe("rules registry", () => {
	it("is valid: unique kebab-case ids, read sources, strength within the source's kind", () => {
		expect(checkRules(rules, REFERENCES, checks)).toEqual([]);
	});

	// `.ca-truncate`, `.ca-clamp` and `.ca-measure` live in the opt-in `styles/text.css`, not in `global.css`: a fix that
	// sends an app to one without the import changes nothing on its page (#1856).
	it("a fix that names a text.css class names its import", () => {
		const bare = rules.filter(
			(r) => /\.ca-(truncate|clamp|measure)\b/.test(r.fix) && !r.fix.includes("styles/text.css")
		);
		expect(bare.map((r) => r.id)).toEqual([]);
	});

	it("has an entry for every detector and every lint rule", () => {
		const detectorsWithRule = new Set(rules.flatMap((r) => (r.detector ? [r.detector] : [])));
		expect(detectors.filter((d) => !detectorsWithRule.has(d as never))).toEqual([]);
		const lintsWithRule = new Set(rules.flatMap((r) => (r.lint ? [r.lint] : [])));
		expect(lints.filter((l) => !lintsWithRule.has(l))).toEqual([]);
	});

	it("fails when a detector or a lint rule is added without an entry", () => {
		const errors = checkRules(rules, REFERENCES, {
			detectors: [...detectors, "brand-new-detector"],
			lints: [...lints, "guard/brand-new-rule"],
		});
		expect(errors).toEqual([
			'detector "brand-new-detector" has no rule in the registry (src/lib/rules)',
			'lint rule "guard/brand-new-rule" has no rule in the registry (src/lib/rules)',
		]);
	});

	const base: Rule = {
		id: "sample-rule",
		title: "Sample",
		check: "A check.",
		why: "A reason.",
		fix: "A fix.",
		strength: "guideline",
		sources: ["W06"],
		severity: "warn",
		checkable: "dom",
	};
	const none = { detectors: [], lints: [] };

	it("rejects a source that does not exist, is not read, or a strength above its kind", () => {
		const unread = REFERENCES.map((r) =>
			r.id === "W06" ? { ...r, verified: { ...r.verified, level: "identity-only" as const } } : r
		);
		expect(checkRules([{ ...base, sources: ["Z99"] }], REFERENCES, none)).toEqual([
			"rule sample-rule: unknown source Z99",
		]);
		expect(checkRules([base], unread, none)).toEqual([
			"rule sample-rule: source W06 was not read (identity-only)",
		]);
		// N11 is a practitioner article (applied-research): it backs `practice`, not `guideline`.
		expect(checkRules([{ ...base, sources: ["N11"] }], REFERENCES, none)).toEqual([
			"rule sample-rule: guideline is above what its sources back (N11 is a applied-research)",
		]);
		expect(
			checkRules([{ ...base, strength: "standard", sources: ["G03"] }], REFERENCES, none)
		).toHaveLength(1);
		expect(
			checkRules([{ ...base, strength: "empirical", sources: ["W06"] }], REFERENCES, none)
		).toHaveLength(1);
	});

	it("rejects a heuristic with sources, a claim without sources, and a bad or repeated id", () => {
		expect(checkRules([{ ...base, strength: "heuristic" }], REFERENCES, none)).toEqual([
			"rule sample-rule: a heuristic has no sources",
		]);
		expect(checkRules([{ ...base, sources: [] }], REFERENCES, none)).toEqual([
			"rule sample-rule: guideline needs at least one source",
		]);
		expect(checkRules([{ ...base, id: "Sample_Rule" }], REFERENCES, none)).toEqual([
			"rule Sample_Rule: id must be kebab-case",
		]);
		expect(checkRules([base, base], REFERENCES, none)).toEqual(["rule sample-rule: duplicate id"]);
	});

	it("caps a strength by the kind of source", () => {
		expect(strengthsBackedBy("standard")).toContain("standard");
		expect(strengthsBackedBy("guideline")).not.toContain("standard");
		expect(strengthsBackedBy("peer-reviewed")).toContain("empirical");
		expect(strengthsBackedBy("preprint")).toEqual(["practice"]);
		expect(strengthsBackedBy("applied-research")).toEqual(["practice"]);
	});

	it("joins ./rules and ./rules/source with every id once", () => {
		const ids = [...measured, ...sourceRules].map((r) => r.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(rules.map((r) => r.id).sort()).toEqual(ids.sort());
	});

	it("keeps every rule in exactly one topic, and getRule finds it", () => {
		expect(TOPICS.flatMap((t) => t.rules)).toHaveLength(rules.length);
		expect(getRule("cls")?.detector).toBe("cls");
		expect(getRule("no-such-rule")).toBeUndefined();
	});

	it("gives every rule a fix, a reason and a check written as a sentence", () => {
		const thin = rules.filter((r) => r.fix.length < 25 || r.why.length < 25).map((r) => r.id);
		expect(thin).toEqual([]);
		expect(rules.filter((r) => !r.check.endsWith(".")).map((r) => r.id)).toEqual([]);
	});
});

describe("findingFrom", () => {
	it("fills a finding with the registry's check, why and fix and what was measured", () => {
		const rule = getRule("tight-stack");
		if (!rule) throw new Error("tight-stack missing");
		const f = findingFrom(rule, "fields of form are stacked 2px apart", { selector: "form" });
		expect(f).toMatchObject({
			rule: "tight-stack",
			severity: rule.severity,
			check: rule.check,
			why: rule.why,
			fix: rule.fix,
			measured: "fields of form are stacked 2px apart",
			selector: "form",
		});
		expect(f.message).toBe(
			`fields of form are stacked 2px apart. Check: ${rule.check} Why: ${rule.why} Fix: ${rule.fix}`
		);
	});

	it("lets a detector lower the severity of a measurement that is only a warning", () => {
		const rule = getRule("cls");
		if (!rule) throw new Error("cls missing");
		expect(findingFrom(rule, "layout shifted 0.05", { severity: "warn" }).severity).toBe("warn");
	});
});

describe("explain", () => {
	it("explains every rule that has a detector (none sits in a source-only topic)", () => {
		const detected = rules.filter((r) => r.detector);
		const explained = detected.map(
			(r) =>
				explain({ detector: r.detector as string, rule: r.id, severity: "warn", message: "x" }).rule
		);
		expect(explained).toEqual(detected.map((r) => r.id));
	});
	it("gives a detector's finding the check, why and fix of its rule, and keeps where it is", () => {
		const rect = { x: 0, y: 8, width: 100, height: 20 };
		const f = explain({
			detector: "gutter",
			severity: "error",
			message: "2px from the left edge",
			selector: "p",
			rect,
		});
		const rule = getRule("gutter");
		expect(f).toMatchObject({
			rule: "gutter",
			measured: "2px from the left edge",
			fix: rule?.fix,
			selector: "p",
			rect,
		});
		expect(f.message.startsWith("2px from the left edge. Check: ")).toBe(true);
	});

	it("reports under the rule a finding names, and keeps its source, owner and viewport", () => {
		const source = { file: "src/routes/+page.svelte", line: 12, column: 5 };
		const viewport = { width: 320, height: 800 };
		const f = explain({
			detector: "target-size",
			rule: "target-size-coarse",
			severity: "warn",
			message: "<button> is 30x30px",
			source,
			owner: "app",
			viewport,
		});
		const rule = getRule("target-size-coarse");
		expect(f).toMatchObject({
			rule: "target-size-coarse",
			severity: "warn",
			fix: rule?.fix,
			source,
			owner: "app",
			viewport,
		});
		expect(() =>
			explain({ detector: "target-size", rule: "gutter", severity: "warn", message: "x" })
		).toThrow('no rule for detector "target-size" under "gutter"');
	});

	it("throws for a detector that has no rule", () => {
		expect(() => explain({ detector: "no-such-detector", severity: "warn", message: "x" })).toThrow(
			'no rule for detector "no-such-detector"'
		);
	});
});

describe("docs page", () => {
	const page = readFileSync(
		join(ROOT, "site/src/content/docs/concepts/design-language.mdx"),
		"utf8"
	);

	it("lists every source a rule cites in its References", () => {
		const listed = new Set(
			page
				.match(/<Refs ids="([^"]*)"/)?.[1]
				.split(/[\s,]+/)
				.filter(Boolean)
		);
		expect([...new Set(rules.flatMap((r) => r.sources))].filter((id) => !listed.has(id))).toEqual(
			[]
		);
	});

	it("renders every rule in the markdown twin the agents read", () => {
		const md = mdxToMarkdown(page);
		for (const r of rules) expect(md).toContain(`\`${r.id}\`: ${r.title}`);
	});
});

describe("generated outputs", () => {
	it("rules.json holds every rule, its topic and the sources it cites", () => {
		const file = buildRules("@codeatlasdev/ui", "0.0.0");
		expect(file.rules).toHaveLength(rules.length);
		expect(file.topics.flatMap((t) => t.rules)).toEqual(rules.map((r) => r.id));
		const cited = new Set(rules.flatMap((r) => r.sources));
		expect(file.sources.map((s) => s.id).sort()).toEqual([...cited].sort());
	});

	it("rules.md lists Check, Why and Fix of every rule and is up to date in the tree", () => {
		const md = rulesMarkdown();
		for (const r of rules) {
			expect(md).toContain(`### \`${r.id}\`: ${r.title}`);
			expect(md).toContain(`- Check: ${r.check}`);
			expect(md).toContain(`- Fix: ${r.fix}`);
		}
		const file = join(ROOT, ".agents/skills/codeatlas-ui/references/rules.md");
		expect(existsSync(file), "run: bun run --cwd packages/ui manifest -- --skill").toBe(true);
		expect(readFileSync(file, "utf8"), "run: bun run --cwd packages/ui manifest -- --skill").toBe(
			md
		);
	});

	it.skipIf(!built("rules.json"))("dist/rules.json is up to date with the registry", () => {
		const shipped = JSON.parse(readFileSync(join(DIST, "rules.json"), "utf8"));
		expect(shipped.rules).toEqual(JSON.parse(JSON.stringify(rules)));
	});
});
