import type { ALIVE_MEASURES } from "../testing/alive.js";
import type { AUDIT_DETECTORS } from "../testing/audit-detectors.js";
import type { RUNTIME_DETECTORS } from "../testing/audit-runtime.js";
import type { DetectorName } from "../testing/detectors.js";
import type { CraftDetectorName } from "../testing/detectors/craft.js";
import type { OptInDetectorName } from "../testing/detectors/opt-in.js";
import type { PageDetectorName } from "../testing/detectors/page.js";

/**
 * How well a rule is backed. A source's kind caps it: a standard backs `standard`, a platform guide
 * `guideline`, a peer-reviewed study `empirical` (read its scope), a practitioner article or a
 * preprint `practice`; `heuristic` is our own judgement and has no source.
 */
export type RuleStrength = "standard" | "guideline" | "empirical" | "practice" | "heuristic";

export type RuleSeverity = "error" | "warn";

/**
 * The kind of app a rule holds in. `web`: a page in a browser, phones included. `native`: a desktop or embedded
 * window (Tauri, Electron) with no browser bar, notch or virtual keyboard, and its type on a desktop scale.
 */
export type RuleProfile = "web" | "native";

/**
 * What can decide the rule: `dom` a computed style or geometry in a rendered page, `static` the source
 * text, `vision` a screenshot, `human` a person reviewing a task.
 */
export type RuleCheckable = "dom" | "static" | "vision" | "human";

/** Every check that reports under its own id: the `detect()` names, the alive measures and the audit's. */
export type RuleDetector =
	| DetectorName
	| PageDetectorName
	| CraftDetectorName
	| OptInDetectorName
	| (typeof ALIVE_MEASURES)[number]
	| (typeof AUDIT_DETECTORS)[number]
	| (typeof RUNTIME_DETECTORS)[number]
	// Measured by `codeatlas-ui audit` alone, which waits and counts requests (#2818).
	| "stuck-loading"
	| "request-loop"
	| "scheme-flash";

export interface Rule {
	/** Kebab-case and stable. The id of the detector when a detector checks it. */
	id: string;
	title: string;
	/** One testable sentence. */
	check: string;
	/** The reason, in the user's terms. */
	why: string;
	/** The library component, prop or token that fixes it. */
	fix: string;
	strength: RuleStrength;
	/** Ids in `site/src/data/evidence/references.json`, read at `claim-read`. Empty only for `heuristic`. */
	sources: string[];
	severity: RuleSeverity;
	/** A finding of it is listed and never fails `check` (exit 0). */
	advisory?: true;
	checkable: RuleCheckable;
	detector?: RuleDetector;
	/** The lint rule that checks it: `tokens/<rule>` (lint-tokens), `ast/<id>` (an ast-grep rule in scripts/lint/ast-grep/rules) or `guard/<rule>` (`codeatlas-ui lint`). */
	lint?: string;
	/** When it applies ("coarse pointer", "body text", ...). */
	scope?: string;
}

/** A group of rules with one theme: the docs page and `rules.md` render one section per topic. */
export interface RuleTopic {
	id: string;
	title: string;
	/** One or two sentences: what the group covers. */
	summary: string;
	rules: readonly Rule[];
}

/** What a failed rule reports: the registry's Check / Why / Fix plus what was measured on the page. */
export interface RuleFinding {
	rule: string;
	severity: RuleSeverity;
	check: string;
	why: string;
	fix: string;
	/** What was found, with the measured values. */
	measured: string;
	/** `measured`, then the registry's check, why and fix, as one line for a log or a report. */
	message: string;
	selector?: string;
	rect?: DOMRectInit;
	/** Dev builds only: where the element is written (`column` counts from 1). */
	source?: { file: string; line: number; column: number };
	/** Where the defect lives: the app's composition, the library (a `ca-*` element with no override of the app), or unknown. */
	owner?: "app" | "library" | "unknown";
	/** The viewport a check that resizes it measured at. */
	viewport?: { width: number; height: number };
}
