import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { PartsData } from "../../lib/testing/parts.ts";
import { REFLOW_WIDTH, widthsOf } from "../../lib/testing/viewports.ts";
import { applyBaseline, readBaseline } from "./baseline.ts";
import { type AuditBrowser, type AuditBrowserPage, type AuditState } from "./browser.ts";
import { unopenedNote } from "./closed.ts";
import { mergeFindings, openEngines } from "./engines.ts";
import { addIgnored } from "./ignored.ts";
import { settle } from "./in-page.ts";
import { type AuditDetectorName } from "./judge.ts";
import { oneUnmeasured, sameLook } from "./notes.ts";
import { type AuditSession, sessionContext } from "./session.ts";
import { resolveTargets } from "./targets.ts";
import {
	type AuditFinding,
	type AuditReport,
	AuditSetupError,
	type Closed,
	type Engine,
	type RouteReport,
	type Scheme,
} from "./types.ts";
import { RELOADED, type Visit, visit } from "./visit.ts";

export { AuditSetupError };

export const DEFAULT_VIEWPORTS = widthsOf("audit");
export const DEFAULT_SCHEMES: Scheme[] = ["light", "dark"];
export const DEFAULT_REFLOW = REFLOW_WIDTH;

export interface AuditOptions {
	/** The app: `http://localhost:5173`. With no `routes` this very URL is the one audited. */
	url: string;
	/** Paths (`/orders`) resolved against `url`, or absolute URLs. */
	routes?: string[];
	/** Widths for the full audit. Default 360, 390, 768, 1280, 1920. */
	viewports?: number[];
	/** The width the reflow check (WCAG 1.4.10) must fit, visited on its own; `false` skips it. Default 320. */
	reflow?: number | false;
	schemes?: Scheme[];
	states?: AuditState[];
	init?: (page: AuditBrowserPage) => Promise<unknown>;
	/** The baseline file: written from this run when it does not exist, else read and the findings it lacks are `new`. */
	baseline?: string;
	/** Where the screenshots and `report.json` go. */
	out: string;
	/** `dist/parts.json`, for `part-override`. Without it that detector does not run. */
	parts?: PartsData;
	/** Activate a few buttons to check that focus stays on them (`focus-after-tap`), with every write to the server stopped. Default false: it acts on the app (#2658). */
	tap?: boolean;
	/** One navigation, in ms. Default 30000. */
	timeoutMs?: number;
	/** The longest the page may take to settle after the load, in ms (hydration, busy regions, fonts). Default 10000. */
	settleMs?: number;
	/** Runtime findings (an error, a console message, a failed request) whose message contains or matches one of these are not reported. */
	runtimeAllow?: (string | RegExp)[];
	/** Opt-in detectors to run as well (`OPT_IN_DETECTORS`: `focus-return`, `painted-over`, …; #2122). */
	detectors?: readonly AuditDetectorName[];
	/** Routes behind a login: a storage state, extra headers, a login run once (`session.ts`). */
	session?: AuditSession;
	cwd?: string;
	log?: (line: string) => void;
	/** The address of a running browser to attach to (`http://127.0.0.1:9222`), in a context of its own (#2216). */
	cdp?: string;
	/** The Chrome, Edge or Chromium to start. Without either: the project's Playwright, else an installed one. */
	chrome?: string;
	/** The engine to run in (#2662); `webkit` and `both` need Playwright's WebKit. Default `chromium`. */
	browser?: Engine | "both";
	/** Replaces the browser lookup and launch (tests). */
	launch?: (engine: Engine) => Promise<AuditBrowser>;
}

// ---- the audit -------------------------------------------------------------------------------------------

/**
 * Renders every route at every width, in every scheme, scrolls to the end, runs the detectors of
 * `@codeatlasdev/ui/testing/detectors` and `/detectors/page` and returns the findings with the registry's check, why and fix.
 * A route that does not render is reported as that and nothing on it is judged; one that renders and cannot be judged is `incomplete`. Writes `report.json` and the screenshots to `out`.
 * Throws {@link AuditSetupError} when no browser can be opened.
 */
export async function auditScreens(options: AuditOptions): Promise<AuditReport> {
	const viewports = options.viewports ?? DEFAULT_VIEWPORTS;
	const schemes = options.schemes ?? DEFAULT_SCHEMES;
	const reflow = options.reflow === undefined ? DEFAULT_REFLOW : options.reflow;
	const timeoutMs = options.timeoutMs ?? 30_000;
	const settleMs = options.settleMs ?? 10_000;
	const log = options.log ?? (() => {});
	for (const w of [...viewports, ...(reflow ? [reflow] : [])])
		if (!(Number.isInteger(w) && w >= 200 && w <= 4000))
			throw new AuditSetupError(`a width must be a whole number from 200 to 4000, got ${w}`);
	if (schemes.length === 0) throw new AuditSetupError("schemes is empty");
	const out = resolve(options.out);
	const baselineFile = options.baseline ? resolve(options.baseline) : undefined;
	// Read first: a baseline that is not one stops the run before a browser starts.
	const baseline = baselineFile ? readBaseline(baselineFile) : null;

	const { url, base, targets } = resolveTargets(options.url, options.routes);

	const engines = await openEngines(options, out, log);
	const { named } = engines;
	const routes: RouteReport[] = [];
	try {
		const login = { width: 1280, height: 800 };
		const session = await sessionContext(options.session, base.href, (extra) =>
			engines.list[0].browser.newContext({
				...extra,
				viewport: login,
				colorScheme: "light",
				deviceScaleFactor: 1,
				hasTouch: false,
			})
		);
		const vopts = {
			out,
			timeoutMs,
			settleMs,
			tap: options.tap ?? false,
			parts: options.parts,
			reflow,
			runtimeAllow: options.runtimeAllow,
			detectors: options.detectors,
			session,
			init: options.init,
		};
		let index = 0;
		for (const t of targets) {
			const states: (AuditState | undefined)[] = [
				undefined,
				...(options.states ?? []).filter((s) => !s.routes || s.routes.includes(t.route)),
			];
			for (const state of states) {
				const r: RouteReport = {
					route: t.route,
					...(state ? { state: state.name } : {}),
					url: t.url,
					rendered: true,
					findings: [],
					captures: [],
					notes: [],
				};
				const closed: Closed[] = [];
				const same = new Map<string, AuditFinding>();
				if (named?.includes("webkit"))
					r.notes.push("webkit: layout shift is estimated (no layout-shift entry)");
				const plan: Pick<Visit, "width" | "reflowOnly">[] = [
					...(reflow ? [{ width: reflow, reflowOnly: true }] : []),
					...viewports.map((width) => ({ width, reflowOnly: false })),
				];
				log(`auditing ${t.route}${state ? ` [${state.name}]` : ""}`);
				visits: for (const p of plan) {
					for (const [scheme, e] of schemes.flatMap((s) =>
						engines.list.map((e) => [s, e] as const)
					)) {
						const at = { ...t, state, index, scheme, ...p };
						const opts = { ...vopts, out: e.out };
						let res = await visit(e.browser, at, opts);
						if (!res.ok && RELOADED.test(res.reason)) res = await visit(e.browser, at, opts);
						if (!res.ok && named) res = { ...res, reason: `${e.name}: ${res.reason}` };
						if (!res.ok) {
							if (res.kind === "render") {
								r.rendered = false;
								r.reason = res.reason;
							} else r.incomplete = res.reason;
							r.findings = [];
							r.captures = [];
							break visits;
						}
						if (named) mergeFindings(r.findings, res.findings, e.name, same);
						else r.findings.push(...res.findings);
						r.captures.push(res.capture);
						if (res.closed) closed.push(res.closed);
						for (const i of res.ignored) addIgnored((r.ignored ??= []), i);
						for (const n of res.notes) if (!r.notes.includes(n)) r.notes.push(n);
					}
				}
				r.notes = oneUnmeasured(r.notes, sameLook(r.captures));
				const unopened = unopenedNote(closed);
				if (unopened) r.notes.push(unopened);
				routes.push(r);
				index++;
			}
		}
	} finally {
		await engines.close();
	}

	const rank = { error: 0, warn: 1 };
	const findings = routes
		.flatMap((r) => r.findings)
		.sort((a, b) => rank[a.severity] - rank[b.severity]);
	const report: AuditReport = {
		url,
		viewports,
		reflow: reflow || 0,
		schemes,
		out,
		routes,
		findings,
		browsers: named,
	};
	if (baselineFile) applyBaseline(report, baselineFile, baseline);
	writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2));
	return report;
}
