import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { explain } from "../../lib/rules/index.ts";
import { DETECTORS, detect, type Finding, observeShifts } from "../../lib/testing/detectors.ts";
import { detectPage, PAGE_DETECTORS, type PageLike } from "../../lib/testing/detectors/page.ts";
import type { PartsData } from "../../lib/testing/parts.ts";
import { REFLOW_WIDTH, VIEWPORTS, widthsOf } from "../../lib/testing/viewports.ts";
import { loadPlaywright } from "../compare.ts";
import { markNew, readBaseline, writeBaseline } from "./baseline.ts";
import {
	type AuditFinding,
	type AuditReport,
	AuditSetupError,
	type Capture,
	type RouteReport,
	type Scheme,
} from "./types.ts";

export { AuditSetupError };

export const MISSING_PLAYWRIGHT =
	"audit needs playwright and a Chromium: bun add -d playwright && bunx playwright install chromium";

export const DEFAULT_VIEWPORTS = widthsOf("audit");
export const DEFAULT_SCHEMES: Scheme[] = ["light", "dark"];
export const DEFAULT_REFLOW = REFLOW_WIDTH;

/** The slice of a Playwright `Route` the tap check uses. */
interface AuditRoute {
	request(): { isNavigationRequest(): boolean; frame(): unknown };
	fulfill(options: { status: number }): Promise<void>;
	continue(): Promise<void>;
}

/** The slice of a Playwright `Page` the audit uses; it extends what the detectors need. */
export interface AuditBrowserPage extends PageLike {
	goto(
		url: string,
		options?: { waitUntil?: "load"; timeout?: number }
	): Promise<{ status(): number } | null>;
	waitForLoadState(state: "networkidle", options?: { timeout?: number }): Promise<void>;
	addInitScript(script: () => void): Promise<unknown>;
	screenshot(options: { path: string; animations?: "disabled"; caret?: "hide" }): Promise<unknown>;
	on(event: "crash", handler: () => void): unknown;
	url(): string;
	mainFrame(): unknown;
	route(url: string, handler: (route: AuditRoute) => unknown): Promise<void>;
	unroute(url: string): Promise<void>;
}

interface AuditContext {
	newPage(): Promise<AuditBrowserPage>;
	close(): Promise<void>;
}

export interface AuditBrowser {
	newContext(options: {
		viewport: { width: number; height: number };
		colorScheme: Scheme;
		deviceScaleFactor: number;
		hasTouch: boolean;
	}): Promise<AuditContext>;
	close(): Promise<void>;
}

/** A state of the screen to audit as well: `setup` puts the page in it (open a dialog, fill a form, switch a tab). */
export interface AuditState {
	name: string;
	/** Only these routes (as given in `routes`); default every route. */
	routes?: string[];
	/** Runs after the page is ready and before the detectors; a throw means the state could not be reached. */
	setup(page: AuditBrowserPage): Promise<void>;
}

export interface AuditOptions {
	/** The app: `http://localhost:5173`. With no `routes` this very URL is the one audited. */
	url: string;
	/** Paths (`/orders`) resolved against `url`, or absolute URLs. */
	routes?: string[];
	/** Widths for the full audit. Default 360, 390, 768, 1280. */
	viewports?: number[];
	/** The width the reflow check (WCAG 1.4.10) must fit, visited on its own; `false` skips it. Default 320. */
	reflow?: number | false;
	schemes?: Scheme[];
	states?: AuditState[];
	/** The baseline file: written from this run when it does not exist, else read and the findings it lacks are `new`. */
	baseline?: string;
	/** Where the screenshots and `report.json` go. */
	out: string;
	/** `dist/parts.json`, for `part-override`. Without it that detector does not run. */
	parts?: PartsData;
	/** Activate a few buttons to check that focus stays on them (`focus-after-tap`). Default true. */
	tap?: boolean;
	/** One navigation, in ms. Default 30000. */
	timeoutMs?: number;
	/** The longest the page may take to settle after the load, in ms (hydration, busy regions, fonts). Default 10000. */
	settleMs?: number;
	cwd?: string;
	log?: (line: string) => void;
	/** Replaces the Playwright lookup and launch (tests). */
	launch?: () => Promise<AuditBrowser>;
}

/** The height of the named viewport of that width, else a phone, tablet or laptop height. */
const heightFor = (width: number) =>
	Object.values(VIEWPORTS).find((v) => v.width === width)?.height ??
	(width < 600 ? 844 : width < 1000 ? 1024 : 800);
const slug = (s: string) =>
	s
		.replace(/^https?:\/\/[^/]+/, "")
		.replace(/[^a-z0-9]+/gi, "-")
		.replace(/^-+|-+$/g, "")
		.toLowerCase() || "index";

/** Playwright's messages carry a call log after the first line. */
const firstLine = (e: unknown) => (e instanceof Error ? e.message : String(e)).split("\n")[0];

// ---- in the page: serialised by Playwright, so self-contained -------------------------------------------

interface ScrollArg {
	maxSteps: number;
	deadline: number;
}

/** Walks the document down to its end, so lazy content, `client:visible` islands and sticky bars have been seen. */
async function scrollThrough({
	maxSteps,
	deadline,
}: ScrollArg): Promise<{ steps: number; capped: boolean }> {
	const t0 = performance.now();
	const el = document.scrollingElement ?? document.documentElement;
	let steps = 0;
	while (steps < maxSteps && performance.now() - t0 < deadline) {
		if (steps > 0 && Math.ceil(scrollY + innerHeight) >= el.scrollHeight - 1)
			return { steps, capped: false };
		window.scrollBy(0, Math.max(100, innerHeight * 0.9));
		await new Promise<void>((r) => setTimeout(r, 40));
		steps++;
	}
	return { steps, capped: Math.ceil(scrollY + innerHeight) < el.scrollHeight - 1 };
}

/** The document, and the largest inner scroller (an app shell whose `main` scrolls), to the top or to the end. */
function scrollTo(where: "top" | "end"): void {
	const to = (el: Element) => {
		el.scrollTop = where === "top" ? 0 : el.scrollHeight;
	};
	let best: Element | null = null;
	let area = 0;
	for (const el of document.body.querySelectorAll("*")) {
		if (el.scrollHeight <= el.clientHeight + 1 || el.clientHeight < innerHeight * 0.4) continue;
		const oy = getComputedStyle(el).overflowY;
		if (oy !== "auto" && oy !== "scroll") continue;
		const a = el.clientHeight * el.clientWidth;
		if (a > area) {
			area = a;
			best = el;
		}
	}
	if (best) to(best);
	window.scrollTo(0, where === "top" ? 0 : document.documentElement.scrollHeight);
}

interface SettleArg {
	deadline: number;
}

/**
 * Waits, up to `deadline`, until the page is done: loaded, fonts ready, no island waiting to hydrate, nothing
 * `aria-busy`, and the page height unchanged for a few frames. Never forever: what is still pending at the
 * deadline is returned, not thrown. Svelte and Kit set no hydration flag, so what the app shows busy is the signal.
 */
async function settle({ deadline }: SettleArg): Promise<string[]> {
	const t0 = performance.now();
	const rendered = (el: HTMLElement) =>
		!el.closest("details:not([open])") &&
		(el.getAttribute("client") !== "visible" ||
			(el.firstElementChild ?? el).getClientRects().length > 0);
	const pending = () => {
		const out: string[] = [];
		if (document.readyState !== "complete") out.push("the document is still loading");
		const islands = [...document.querySelectorAll<HTMLElement>("astro-island[ssr]")].filter(
			rendered
		);
		if (islands.length) out.push(`${islands.length} island(s) not hydrated`);
		const busy = document.querySelectorAll('[aria-busy="true"]').length;
		if (busy) out.push(`${busy} region(s) still aria-busy`);
		return out;
	};
	const left = () => Math.max(0, deadline - (performance.now() - t0));
	await Promise.race([document.fonts.ready, new Promise<void>((r) => setTimeout(r, left()))]);
	let height = -1;
	let still = 0;
	for (;;) {
		const now = document.documentElement.scrollHeight;
		still = now === height ? still + 1 : 0;
		height = now;
		const p = pending();
		if (p.length === 0 && still >= 3) return [];
		if (performance.now() - t0 > deadline)
			return p.length ? p : still < 3 ? ["the page height kept changing"] : [];
		await new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 30)));
	}
}

/** True when the page shows nothing: no text and no media or control. */
function isBlank(): boolean {
	const b = document.body;
	if (!b) return true;
	return (
		// oxlint-disable-next-line unicorn/prefer-dom-node-text-content -- the RENDERED text is the question: textContent would count a script or a hidden node
		(b.innerText ?? "").trim() === "" &&
		!b.querySelector("img,svg,canvas,video,iframe,input,select,textarea,button,[role=img]")
	);
}

// ---- one visit -------------------------------------------------------------------------------------------

/** A dev server that reloads mid-run (a dependency it just optimised) destroys the page under the detectors: that visit is run again once. */
const RELOADED = /Execution context was destroyed/;

interface Visit {
	route: string;
	url: string;
	state?: AuditState;
	index: number;
	width: number;
	/** The reflow visit: only the 320 px check. */
	reflowOnly: boolean;
	scheme: Scheme;
}

/** `render`: the route itself failed (HTTP error, timeout, crash, blank, a state out of reach). `audit`: the route rendered and the audit could not judge it. */
type VisitResult =
	| { ok: true; findings: AuditFinding[]; capture: Capture; notes: string[] }
	| { ok: false; reason: string; kind: "render" | "audit" };

/** What Playwright says when a control took the document away under a call. */
const NAVIGATED = /Execution context was destroyed|frame was detached/;

/**
 * `focus-after-tap`, run after everything else is judged: it activates controls, and a control may navigate.
 * While the taps run, a navigation of the page is answered with nothing (204), so the page stays where it was
 * and the next control is judged on it; one that still gets away (a script reloading the page) ends the check
 * with a note and leaves the findings of the page alone.
 */
async function tapCheck(page: AuditBrowserPage, notes: string[]): Promise<Finding[]> {
	const main = page.mainFrame();
	await page.route("**/*", (route) => {
		const req = route.request();
		return req.isNavigationRequest() && req.frame() === main
			? route.fulfill({ status: 204 })
			: route.continue();
	});
	try {
		return await detect(page, { only: ["focus-after-tap"] });
	} catch (e) {
		if (!NAVIGATED.test(firstLine(e))) throw e;
		notes.push(
			"a control navigated the page during the tap check: the controls after it were not tried"
		);
		return [];
	} finally {
		await page.unroute("**/*").catch(() => {});
	}
}

async function visit(
	browser: AuditBrowser,
	v: Visit,
	o: Required<Pick<AuditOptions, "out" | "timeoutMs" | "settleMs" | "tap">> &
		Pick<AuditOptions, "parts" | "reflow">
): Promise<VisitResult> {
	const viewport = { width: v.width, height: heightFor(v.width) };
	// Up to a tablet width the page is a touch screen: `hasTouch` makes `(pointer: coarse)` and `(hover: none)` match
	// in the page itself, so the library's 44 px rule (CSS) and the target-size detector judge the same layout.
	const ctx = await browser.newContext({
		viewport,
		colorScheme: v.scheme,
		deviceScaleFactor: 1,
		hasTouch: v.width <= COARSE_MAX_WIDTH,
	});
	try {
		const page = await ctx.newPage();
		let crashed = false;
		page.on("crash", () => {
			crashed = true;
		});
		await page.addInitScript(observeShifts);
		const notes: string[] = [];

		// 1. render: a failure here is "could not render", never a critique
		try {
			const res = await page.goto(v.url, { waitUntil: "load", timeout: o.timeoutMs });
			if (res && res.status() >= 400)
				return { ok: false, reason: `HTTP ${res.status()}`, kind: "render" };
			try {
				await page.waitForLoadState("networkidle", { timeout: Math.min(o.settleMs, 5000) });
			} catch {
				notes.push(`the network was not idle after ${Math.min(o.settleMs, 5000)} ms`);
			}
			const walked = (await page.evaluate(scrollThrough, {
				maxSteps: 60,
				deadline: o.settleMs,
			})) as {
				capped: boolean;
			};
			if (walked.capped) notes.push("the page kept growing: scrolled 60 screens, not to its end");
			const pending = (await page.evaluate(settle, { deadline: o.settleMs })) as string[];
			if (pending.length) notes.push(`still pending after ${o.settleMs} ms: ${pending.join(", ")}`);
			if ((await page.evaluate(isBlank)) as boolean)
				return { ok: false, reason: "the page rendered nothing", kind: "render" };
			if (v.state) {
				try {
					await v.state.setup(page);
				} catch (e) {
					return {
						ok: false,
						reason: `state "${v.state.name}" could not be reached: ${firstLine(e)}`,
						kind: "render",
					};
				}
				await page.evaluate(settle, { deadline: o.settleMs });
			}
		} catch (e) {
			return { ok: false, reason: crashed ? "the page crashed" : firstLine(e), kind: "render" };
		}

		// 2. screenshots: the end, then the top, before the detectors touch focus or scroll
		const base = `${String(v.index).padStart(2, "0")}-${slug(v.route)}${v.state ? `-${slug(v.state.name)}` : ""}-${v.width}-${v.scheme}`;
		const top = join(o.out, `${base}-top.png`);
		const end = join(o.out, `${base}-end.png`);
		try {
			await page.evaluate(scrollTo, "end");
			await page.screenshot({ path: end, animations: "disabled", caret: "hide" });
			await page.evaluate(scrollTo, "top");
			await page.screenshot({ path: top, animations: "disabled", caret: "hide" });
		} catch (e) {
			return crashed
				? { ok: false, reason: "the page crashed", kind: "render" }
				: { ok: false, reason: `the screenshots failed: ${firstLine(e)}`, kind: "audit" };
		}

		// 3. judge
		try {
			const detected = v.reflowOnly
				? await detectPage(page, { only: ["reflow"], reflowWidth: o.reflow || DEFAULT_REFLOW })
				: [
						...(await detect(page, { only: DETECTORS_NO_TAP })),
						...(await detectPage(page, {
							only: PAGE_DETECTORS.filter(
								(d) => d !== "reflow" && (d !== "part-override" || o.parts)
							),
							parts: o.parts,
						})),
						...(o.tap ? await tapCheck(page, notes) : []),
					];
			const findings = detected.map((d): AuditFinding => {
				const f = explain(d);
				return {
					...f,
					route: v.route,
					...(v.state ? { state: v.state.name } : {}),
					scheme: v.scheme,
					viewport: f.viewport ?? viewport,
				};
			});
			return {
				ok: true,
				findings,
				capture: { viewport: v.width, scheme: v.scheme, top, end },
				notes,
			};
		} catch (e) {
			return crashed
				? { ok: false, reason: "the page crashed", kind: "render" }
				: { ok: false, reason: firstLine(e), kind: "audit" };
		}
	} finally {
		await ctx.close().catch(() => {});
	}
}

/** The widest viewport the audit renders as a touch screen. */
const COARSE_MAX_WIDTH = 768;

const DETECTORS_NO_TAP = DETECTORS.filter((d) => d !== "focus-after-tap");

// ---- the audit -------------------------------------------------------------------------------------------

/**
 * Renders every route at every width, in every scheme, scrolls to the end, runs the detectors of
 * `@codeatlasdev/ui/testing/detectors` and `/detectors/page` and returns the findings with the registry's check, why and fix.
 * A route that does not render is reported as that and nothing on it is judged; one that renders and cannot be judged is `incomplete`. Writes `report.json` and the screenshots to `out`.
 * Throws {@link AuditSetupError} when Playwright or Chromium is missing.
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
	const baselineKeys = baselineFile ? readBaseline(baselineFile) : null;

	let base: URL;
	try {
		base = new URL(options.url);
	} catch {
		throw new AuditSetupError(`not a URL: ${options.url}`);
	}
	const targets = (options.routes?.length ? options.routes : [base.pathname + base.search]).map(
		(route) => {
			try {
				return { route, url: new URL(route, base).href };
			} catch {
				throw new AuditSetupError(`not a route: ${route}`);
			}
		}
	);

	let launch = options.launch;
	if (!launch) {
		const pw = loadPlaywright(options.cwd ?? process.cwd());
		if (!pw) throw new AuditSetupError(MISSING_PLAYWRIGHT);
		launch = () => pw.chromium.launch() as unknown as Promise<AuditBrowser>;
	}
	let browser: AuditBrowser;
	try {
		browser = await launch();
	} catch (e) {
		throw new AuditSetupError(`${firstLine(e)}\n${MISSING_PLAYWRIGHT}`);
	}

	mkdirSync(out, { recursive: true });
	const routes: RouteReport[] = [];
	const vopts = {
		out,
		timeoutMs,
		settleMs,
		tap: options.tap ?? true,
		parts: options.parts,
		reflow,
	};
	try {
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
				const plan: Pick<Visit, "width" | "reflowOnly">[] = [
					...(reflow ? [{ width: reflow, reflowOnly: true }] : []),
					...viewports.map((width) => ({ width, reflowOnly: false })),
				];
				log(`auditing ${t.route}${state ? ` [${state.name}]` : ""}`);
				visits: for (const p of plan) {
					for (const scheme of schemes) {
						const at = { ...t, state, index, scheme, ...p };
						let res = await visit(browser, at, vopts);
						if (!res.ok && RELOADED.test(res.reason)) res = await visit(browser, at, vopts);
						if (!res.ok) {
							if (res.kind === "render") {
								r.rendered = false;
								r.reason = res.reason;
							} else r.incomplete = res.reason;
							r.findings = [];
							r.captures = [];
							break visits;
						}
						r.findings.push(...res.findings);
						r.captures.push(res.capture);
						for (const n of res.notes) if (!r.notes.includes(n)) r.notes.push(n);
					}
				}
				routes.push(r);
				index++;
			}
		}
	} finally {
		await browser.close();
	}

	const rank = { error: 0, warn: 1 };
	const findings = routes
		.flatMap((r) => r.findings)
		.sort((a, b) => rank[a.severity] - rank[b.severity]);
	const report: AuditReport = {
		url: options.url,
		viewports,
		reflow: reflow || 0,
		schemes,
		out,
		routes,
		findings,
	};
	if (baselineFile) {
		if (baselineKeys) {
			markNew(findings, baselineKeys);
			const fresh = findings.filter((f) => f.new).length;
			report.baseline = {
				file: baselineFile,
				mode: "compared",
				existing: findings.length - fresh,
				new: fresh,
			};
		} else if (routes.every((r) => r.rendered && !r.incomplete)) {
			writeBaseline(baselineFile, findings);
			report.baseline = { file: baselineFile, mode: "written", existing: findings.length, new: 0 };
		} else {
			report.baseline = { file: baselineFile, mode: "skipped", existing: 0, new: 0 };
		}
	}
	writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2));
	return report;
}
