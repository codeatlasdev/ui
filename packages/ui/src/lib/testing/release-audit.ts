/**
 * The verdict of a release audit (#1071): `@codeatlasdev/ui/testing/audit`. The matrix and the detectors
 * are on the "Release audit" page; this is the part every harness rewrites and gets wrong: deciding
 * whether the run can be trusted. Pure functions plus two small Playwright helpers, no runtime
 * dependency (a runner imports it alone).
 *
 * ```ts
 * const expected = expectedVisits(scenes, projects);          // write it to expected-scenes.json
 * // per visit: const rec = await auditVisit(scene, project, { overflow, axe, cls, … });
 * const verdict = auditVerdict({ expected, visits, waivers, discovery });
 * console.log(formatReport(verdict));
 * if (!verdict.ok) process.exit(1);
 * ```
 *
 * The run FAILS when: a `serious` finding has no exception, a detector threw (the visit may be
 * incomplete), a visit expected from the scenes and projects has no result, discovery of dynamic
 * scenes failed (an error never silently drops scenes: only an empty list does), or nothing was expected.
 */

/** `serious` fails the run unless waived; `moderate` and `minor` are counted and reported. */
export type AuditSeverity = "serious" | "moderate" | "minor";

/** What a detector returns for one visit. */
export interface DetectorFinding {
	/** The rule inside the detector, e.g. `overflow-x` or an axe rule id. */
	rule: string;
	severity: AuditSeverity;
	/** A CSS selector of the element, when there is one. */
	selector?: string;
	message?: string;
}

/** A finding with its origin, stamped by {@link auditVisit}. */
export interface AuditFinding extends DetectorFinding {
	detector: string;
	scene: string;
	project?: string;
}

/** A detector that threw: the visit is incomplete, so the run cannot pass. */
export interface DetectorError {
	detector: string;
	message: string;
}

/** The result of one visit: one scene in one project (viewport, scheme). */
export interface VisitRecord {
	scene: string;
	project: string;
	findings: AuditFinding[];
	errors: DetectorError[];
}

export interface VisitKey {
	scene: string;
	project: string;
}

/**
 * An exception: narrow, capped and owned. It waives only `serious` findings whose cause is outside the
 * repository, matched by detector + scene + rule + a part of the selector. `ceiling` is the count measured
 * when it was recorded: findings above it fail, so a regression behind an old exception is not hidden.
 */
export interface Waiver {
	detector: string;
	scene: string;
	rule: string;
	/** A part of the finding's selector (`includes`). Required: an exception for a whole rule is too wide. */
	selector: string;
	ceiling: number;
	/** The open issue that tracks the cause. */
	issue: number;
	reason: string;
}

/** The ids a discovery found for a dynamic scene, or why it could not. */
export interface Discovery {
	source: string;
	ids: string[];
	error?: string;
}

export interface WaiverUse {
	waiver: Waiver;
	/** Findings it matched, over every project. */
	found: number;
	ceiling: number;
}

export interface Verdict {
	ok: boolean;
	/** Expected visits that have a result. */
	visited: number;
	expected: number;
	missing: VisitKey[];
	errors: (DetectorError & VisitKey)[];
	failedDiscovery: Discovery[];
	/** Serious findings without an exception, or above its ceiling. */
	unwaived: AuditFinding[];
	waivers: WaiverUse[];
	/** Exceptions that matched nothing: remove them. */
	expired: Waiver[];
	/** moderate and minor findings (never fail). */
	notes: number;
	failures: string[];
}

const positive = (n: number) => Number.isInteger(n) && n > 0;

function checkWaiver(w: Waiver): void {
	const bad = (what: string) => {
		throw new Error(`invalid waiver ${w.detector}/${w.scene}/${w.rule}: ${what}`);
	};
	for (const k of ["detector", "scene", "rule", "selector", "reason"] as const)
		if (!w[k]?.trim()) bad(`${k} is required`);
	if (!positive(w.ceiling))
		bad("ceiling must be a positive integer (the count measured when recorded)");
	if (!positive(w.issue)) bad("issue must be the number of an open issue");
}

const visitName = (v: VisitKey) => `${v.project} / ${v.scene}`;
const keyOf = (v: VisitKey) => `${v.project}\n${v.scene}`;

/** Every scene in every project: the visits the run must have results for. */
export function expectedVisits(scenes: readonly string[], projects: readonly string[]): VisitKey[] {
	return projects.flatMap((project) => scenes.map((scene) => ({ scene, project })));
}

/**
 * Runs the detectors of one visit one after another. A detector that throws does not stop the others:
 * its error is recorded, and the verdict fails on it.
 */
export async function auditVisit(
	scene: string,
	project: string,
	detectors: Record<string, () => Promise<readonly DetectorFinding[]> | readonly DetectorFinding[]>
): Promise<VisitRecord> {
	const findings: AuditFinding[] = [];
	const errors: DetectorError[] = [];
	for (const [detector, run] of Object.entries(detectors)) {
		try {
			for (const f of await run()) findings.push({ ...f, detector, scene, project });
		} catch (e) {
			errors.push({ detector, message: e instanceof Error ? e.message : String(e) });
		}
	}
	return { scene, project, findings, errors };
}

/** Lists the ids of dynamic scenes. A throw is kept as `error` (the run fails); an empty list is just empty. */
export async function discover(
	source: string,
	load: () => Promise<string[]> | string[]
): Promise<Discovery> {
	try {
		return { source, ids: await load() };
	} catch (e) {
		return { source, ids: [], error: e instanceof Error ? e.message : String(e) };
	}
}

/** Decides the run. Throws on an invalid exception (no issue, no reason, no ceiling, an unbounded match). */
export function auditVerdict(input: {
	expected: readonly VisitKey[];
	visits: readonly VisitRecord[];
	waivers?: readonly Waiver[];
	discovery?: readonly Discovery[];
}): Verdict {
	const waivers = input.waivers ?? [];
	for (const w of waivers) checkWaiver(w);

	const byKey = new Map(input.visits.map((v) => [keyOf(v), v]));
	const missing = input.expected.filter((e) => !byKey.has(keyOf(e)));
	const failedDiscovery = (input.discovery ?? []).filter((d) => d.error !== undefined);
	const records = [...byKey.values()];
	const errors = records.flatMap((v) =>
		v.errors.map((e) => ({ ...e, scene: v.scene, project: v.project }))
	);

	const uses: WaiverUse[] = waivers.map((waiver) => ({
		waiver,
		found: 0,
		ceiling: waiver.ceiling,
	}));
	const matches = (w: Waiver, f: AuditFinding) =>
		w.detector === f.detector &&
		w.scene === f.scene &&
		w.rule === f.rule &&
		(f.selector ?? "").includes(w.selector);
	const unwaived: AuditFinding[] = [];
	let notes = 0;
	for (const f of records.flatMap((v) => v.findings)) {
		if (f.severity !== "serious") {
			notes++;
			continue;
		}
		const hit = uses.filter((u) => matches(u.waiver, f));
		for (const u of hit) u.found++;
		// The first matching exception with room takes it; none with room means it is above the ceiling.
		const room = hit.find((u) => u.found <= u.ceiling);
		if (!room) unwaived.push(f);
	}
	const expired = uses.filter((u) => u.found === 0).map((u) => u.waiver);

	const failures: string[] = [];
	if (input.expected.length === 0)
		failures.push("no visits expected: an audit of nothing proves nothing");
	for (const m of missing) failures.push(`missing visit: ${visitName(m)}`);
	for (const e of errors)
		failures.push(`detector ${e.detector} threw on ${visitName(e)}: ${e.message}`);
	for (const d of failedDiscovery) failures.push(`discovery of ${d.source} failed: ${d.error}`);
	for (const f of unwaived)
		failures.push(
			`serious ${f.detector}/${f.rule} on ${f.project ? `${f.project} / ` : ""}${f.scene}${f.selector ? ` (${f.selector})` : ""}${f.message ? `: ${f.message}` : ""}`
		);

	return {
		ok: failures.length === 0,
		visited: input.expected.length - missing.length,
		expected: input.expected.length,
		missing,
		errors,
		failedDiscovery,
		unwaived,
		waivers: uses.map(({ waiver, found, ceiling }) => ({ waiver, found, ceiling })),
		expired,
		notes,
		failures,
	};
}

/** The report as Markdown. The first line is `N of M visits`; the second is the verdict. */
export function formatReport(v: Verdict): string {
	const out = [`${v.visited} of ${v.expected} visits`, "", v.ok ? "PASS" : "FAIL"];
	if (v.failures.length) out.push("", "## Failures", ...v.failures.map((f) => `- ${f}`));
	const used = v.waivers.filter((w) => w.found > 0);
	if (used.length)
		out.push(
			"",
			"## Exceptions (findings / ceiling)",
			...used.map(
				({ waiver: w, found, ceiling }) =>
					`- ${found} / ${ceiling} ${w.detector}/${w.rule} on ${w.scene} (${w.selector}): #${w.issue}, ${w.reason}${found > ceiling ? " ABOVE CEILING" : ""}`
			)
		);
	if (v.expired.length)
		out.push(
			"",
			"## Exceptions that matched nothing (expired: remove them)",
			...v.expired.map(
				(w) => `- ${w.detector}/${w.rule} on ${w.scene} (${w.selector}): #${w.issue}`
			)
		);
	if (v.notes) out.push("", `${v.notes} moderate or minor finding(s), not blocking.`);
	return `${out.join("\n")}\n`;
}

/** Slow-API options. `AUDIT_SLOW_API=1` switches the mode on ({@link slowApiEnabled}). */
export interface SlowApiOptions {
	/** Shortest delay in ms. @default 300 */
	min?: number;
	/** Longest delay in ms. @default 1500 */
	max?: number;
	/** Changes which URL gets which delay, with the same range. @default "" */
	seed?: string;
	/** Which requests to hold back. @default "**\/api/**" */
	match?: string | RegExp;
	/** Replaces the real wait; for tests. */
	sleep?: (ms: number) => Promise<void>;
}

/** FNV-1a: a stable 32-bit hash, so what depends on it (a delay, a shard) reproduces. */
export function hash(text: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
	return h;
}

/** The same URL always waits the same time (hash of seed + URL), so a failing run reproduces. */
export function slowDelay(
	url: string,
	o: Pick<SlowApiOptions, "min" | "max" | "seed"> = {}
): number {
	const { min = 300, max = 1500, seed = "" } = o;
	if (!(min <= max)) throw new Error(`slow API: min ${min} is above max ${max}`);
	return min + (hash(seed + url) % (max - min + 1));
}

/** True when the run asked for the slow-API mode (`AUDIT_SLOW_API=1`). */
export const slowApiEnabled = (env: Record<string, string | undefined>): boolean =>
	env.AUDIT_SLOW_API === "1";

/** What {@link slowApi} needs of a Playwright `Page` (or `BrowserContext`). */
export interface RoutablePage {
	route(
		url: string | RegExp,
		handler: (route: { request(): { url(): string }; continue(): Promise<void> }) => unknown
	): Promise<unknown>;
}

/**
 * Holds every API call back 300 to 1500 ms (by the hash of its URL), so data that arrives late and
 * pushes the screen (layout shift) shows up in the audit; with a fast local API it appears only by luck.
 * Call it before `goto`.
 */
export async function slowApi(page: RoutablePage, o: SlowApiOptions = {}): Promise<void> {
	const sleep =
		o.sleep ??
		((ms: number) => {
			const { promise, resolve } = Promise.withResolvers<void>();
			setTimeout(resolve, ms);
			return promise;
		});
	await page.route(o.match ?? "**/api/**", async (route) => {
		await sleep(slowDelay(route.request().url(), o));
		await route.continue();
	});
}

/**
 * The server of the tree under test, from `BASE_URL`. A `baseURL` with no `webServer` points at the dev
 * server of ANOTHER tree (a release worktree audits the wrong code), so there is no default.
 */
export function requireBaseUrl(env: Record<string, string | undefined>): string {
	const raw = env.BASE_URL?.trim();
	let url: URL | null = null;
	try {
		url = raw ? new URL(raw) : null;
	} catch {}
	if (!url || !/^https?:$/.test(url.protocol))
		throw new Error(
			`BASE_URL is required and must be an http(s) URL (got ${raw ? `"${raw}"` : "nothing"}): the audit must say which server it tests`
		);
	return url.origin;
}

/**
 * `extraHTTPHeaders` for a Playwright project behind a proxy: a build run with
 * `ADDRESS_HEADER=X-Forwarded-For` answers 500 to a request without it, and routes limited per IP need a
 * different IP per project. Put it on every context (setup, config, discovery), not only on the tests.
 */
export function clientHeaders(
	project: string,
	projects: readonly string[]
): Record<"X-Forwarded-For", string> {
	const i = projects.indexOf(project);
	if (i < 0) throw new Error(`client headers: project ${project} is not in the project list`);
	return { "X-Forwarded-For": `10.77.${(i >> 8) & 255}.${(i & 255) + 1}` };
}
