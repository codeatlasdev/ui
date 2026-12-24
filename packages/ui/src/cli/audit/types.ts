import type { RuleFinding } from "../../lib/rules/index.ts";
import type { IgnoredFinding } from "../../lib/testing/detectors/ignore.ts";

/** The audit could not start or the input is wrong: no Playwright, no Chromium, a bad option or baseline. Not a result about a screen. */
export class AuditSetupError extends Error {}

export type Scheme = "light" | "dark";

/** A browser engine the audit drives. */
export type Engine = "chromium" | "webkit";

/** A finding of the registry (check, why, fix, measured value) plus where it was seen. */
export interface AuditFinding extends Omit<RuleFinding, "viewport"> {
	/** The route as given (`/orders`), or the path of the URL when no route was given. */
	route: string;
	/** The name of the state this visit reached (`states` option), when it was not the route itself. */
	state?: string;
	scheme: Scheme;
	viewport: { width: number; height: number };
	/** What the finding is on, in words that stay when the page around it changes: `button "Save"`. */
	element?: string;
	/** The engines it was found in, when the run was not Chromium alone (`--browser`). */
	browsers?: Engine[];
	/** Against a baseline: true for a finding that is not in it. Absent without one. */
	new?: boolean;
}

/** A finding the page excuses with `data-ca-audit-ignore`, once per route: not counted, never hidden (#2191). */
export interface IgnoredReport {
	rule: string;
	selector?: string;
	measured: string;
	reason: string;
}

/** The two screenshots of one route at one viewport and scheme: the top and the end of the page. */
export interface Capture {
	viewport: number;
	scheme: Scheme;
	top: string;
	end: string;
}

/** What happened to one route. A route that did not render has a `reason` and is never critiqued. */
/** Parts of a page that open on a press: the audit judges the default state only. */
export interface Closed {
	tabs: number;
	dialogs: number;
}

export interface RouteReport {
	route: string;
	state?: string;
	url: string;
	rendered: boolean;
	/** Why it did not render: `HTTP 500`, a timeout, a crash. */
	reason?: string;
	/** The route rendered and the audit could not judge it (a detector or a screenshot failed): the answer is incomplete, nothing on it is reported. */
	incomplete?: string;
	findings: AuditFinding[];
	captures: Capture[];
	/** Excused in the markup (`data-ca-audit-ignore`), with the reason written there. */
	ignored?: IgnoredReport[];
	/** Things that did not fail the audit but the reader should know (a skeleton still busy at the deadline). */
	notes: string[];
}

export interface BaselineInfo {
	file: string;
	/**
	 * `written`: the file did not exist and now holds the current findings; `compared`: it was read;
	 * `skipped`: the file did not exist and a route did not render, so the findings are not complete and nothing was written.
	 */
	mode: "written" | "compared" | "skipped";
	/** Findings that are in the baseline. */
	existing: number;
	/** Findings that are not (always 0 when written). */
	new: number;
	/** The file was written before 5.2 and knows where each finding was, not what it was on: anything added above makes old ones new. */
	outdated?: boolean;
}

export interface AuditReport {
	url: string;
	viewports: number[];
	reflow: number;
	schemes: Scheme[];
	out: string;
	/** With `--all`: the pages with no address of their own, not audited (#2611). */
	skipped?: string[];
	routes: RouteReport[];
	/** Every finding of every rendered route, errors first. */
	findings: AuditFinding[];
	baseline?: BaselineInfo;
	/** The engines of the run, when it was not Chromium alone. */
	browsers?: Engine[];
}

/** `render`: the route itself failed (HTTP error, timeout, crash, blank, a state out of reach). `audit`: the route rendered and the audit could not judge it. */
export type VisitResult =
	| {
			ok: true;
			findings: AuditFinding[];
			closed?: Closed;
			ignored: IgnoredFinding[];
			capture: Capture;
			notes: string[];
	  }
	| { ok: false; reason: string; kind: "render" | "audit" };
