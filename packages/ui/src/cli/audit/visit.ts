// One visit of one route at one width and scheme: render, screenshots, detectors (split from engine.ts).
import { join } from "node:path";
import { observeRuntime } from "../../lib/testing/audit-runtime.ts";
import { observeShifts } from "../../lib/testing/detectors.ts";
import { holdScheme } from "../../lib/testing/scheme.ts";
import { type AuditBrowser, type AuditState, firstLine } from "./browser.ts";
import { closedInPage } from "./closed.ts";
import { describeInPage } from "./describe.ts";
import type { AuditOptions } from "./engine.ts";
import { type IgnoredFinding, ignoredInPage } from "./ignored.ts";
import { isBlank, scrollThrough, settle } from "./in-page.ts";
import { explained, judgeVisit } from "./judge.ts";
import { observeRepeats, unfinished } from "./loading.ts";
import { observeScheme, schemeFlash } from "./scheme-flash.ts";
import type { SessionContext } from "./session.ts";
import { heightFor, takeShots } from "./shots.ts";
import type { AuditFinding, Closed, Scheme, VisitResult } from "./types.ts";

/** A dev server that reloads mid-run destroys the page under the detectors: that visit is run again once. */
export const RELOADED = /Execution context was destroyed/;

export interface Visit {
	route: string;
	url: string;
	state?: AuditState;
	index: number;
	width: number;
	/** The reflow visit: only the 320 px check. */
	reflowOnly: boolean;
	scheme: Scheme;
}

export async function visit(
	browser: AuditBrowser,
	v: Visit,
	o: Required<Pick<AuditOptions, "out" | "timeoutMs" | "settleMs" | "tap">> &
		Judged & { session: SessionContext; init?: AuditOptions["init"] }
): Promise<VisitResult> {
	const viewport = { width: v.width, height: heightFor(v.width) };
	// Up to a tablet width the page is a touch screen: `hasTouch` makes `(pointer: coarse)` and `(hover: none)` match
	// in the page itself, so the library's 44 px rule (CSS) and the target-size detector judge the same layout.
	const ctx = await browser.newContext({
		...o.session,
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
		// Before the load: an error thrown while the page hydrates is the one this exists for (#1851).
		const origin = new URL(v.url).origin;
		const runtime = v.reflowOnly ? null : observeRuntime(page, { origin, allow: o.runtimeAllow });
		const repeats = runtime && observeRepeats(page, { origin, allow: o.runtimeAllow });
		await page.addInitScript(observeShifts);
		const flashes = v.scheme === "dark" && o.detectors?.includes("scheme-flash");
		if (flashes) await page.addInitScript(observeScheme);
		await page.addInitScript(holdScheme[v.scheme]);
		const failed = await o.init?.(page).then(() => undefined, firstLine);
		if (failed)
			return { ok: false, reason: `the setup file's init failed: ${failed}`, kind: "audit" };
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

		// 2. screenshots, before the detectors touch focus or scroll
		const shot = await takeShots(page, o.out, v);
		if (typeof shot === "string")
			return crashed
				? { ok: false, reason: "the page crashed", kind: "render" }
				: { ok: false, reason: `the screenshots failed: ${shot}`, kind: "audit" };
		const { top, end } = shot;
		// 3. judge
		try {
			const detected = await judgeVisit(page, { ...o, reflowOnly: v.reflowOnly }, notes, runtime);
			if (repeats) detected.push(...(await unfinished(page, repeats)));
			if (flashes) detected.push(...(await schemeFlash(page)));
			const on = await page.evaluate(
				describeInPage,
				detected.map((d) => d.selector ?? "")
			);
			const findings = detected.map((d, i): AuditFinding => {
				const f = explained(d);
				return {
					...f,
					...(on[i] ? { element: on[i] } : {}),
					route: v.route,
					...(v.state ? { state: v.state.name } : {}),
					scheme: v.scheme,
					viewport: f.viewport ?? viewport,
				};
			});
			return {
				ok: true,
				findings,
				ignored: (await page.evaluate(ignoredInPage)) as IgnoredFinding[],
				...(v.reflowOnly ? {} : { closed: (await page.evaluate(closedInPage)) as Closed }),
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
const COARSE_MAX_WIDTH = 768;
type Judged = Pick<AuditOptions, "parts" | "reflow" | "runtimeAllow" | "detectors">;
