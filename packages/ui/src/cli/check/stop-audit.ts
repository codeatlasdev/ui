// The browser half of the stop hook (#1810): when the static check is clean and the turn changed a route, the
// routes it touched are audited on the dev server before the agent may stop. A light pass, so it fits the hook's
// 60 s: at most `STOP_AUDIT_ROUTES` routes at 390 and 1280 px, light only, no reflow or tap pass, each load capped.
// What blocks: an error finding or a route that does not render. No dev server, no Playwright or a slow run never
// block: the hook says why it skipped. A set of changes that passed is not audited again at the next stop
// (`.codeatlas/stop-audit.json`). Opt-in: it runs only with `"stopAudit": true` in ui-guard.config.json (#2122).
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AuditOptions } from "../audit/engine.ts";
import type { AuditReport } from "../audit/types.ts";
import { type DevUrl, findDevUrl } from "../dev-url.ts";
import { appRoutes } from "../routes-command.ts";
import { SOURCE } from "../routes.ts";
import { changedFiles, type Git } from "./run.ts";

export const STOP_AUDIT_ROUTES = 3;
/** The whole pass, in ms: under the 60 s the hooks get, with the static check before it. */
export const STOP_AUDIT_MS = 40_000;

/** What the stop hook does with the audit: `block` sends the agent back with the text, `note` only says why it skipped. */
export interface StopAuditResult {
	block?: string;
	note?: string;
}

export interface StopAuditDeps {
	git?: Git;
	devUrl?: (cwd: string) => DevUrl;
	/** Runs the audit (`auditScreens`); replaced in tests. */
	audit?: (o: AuditOptions) => Promise<AuditReport>;
	deadlineMs?: number;
}

const PASSED = join(".codeatlas", "stop-audit.json");

/** The changed files and when each was last written: equal fingerprints, nothing new to audit. */
const fingerprint = (cwd: string, git?: Git) =>
	changedFiles(cwd, git, SOURCE)
		.map((f) => {
			try {
				return `${f}@${statSync(join(cwd, f)).mtimeMs}`;
			} catch {
				return f;
			}
		})
		.join("\n");

export async function stopAudit(cwd: string, deps: StopAuditDeps = {}): Promise<StopAuditResult> {
	let routes: string[];
	let print: string;
	try {
		routes = appRoutes(cwd, true, deps.git).routes;
		print = fingerprint(cwd, deps.git);
	} catch {
		return {}; // not a git repository: the static check already said so
	}
	if (!routes.length) return {};
	try {
		if (JSON.parse(readFileSync(join(cwd, PASSED), "utf8")).passed === print) return {};
	} catch {
		// no audit passed yet
	}
	const dev = (deps.devUrl ?? findDevUrl)(cwd);
	if (dev.url === null) return { note: `audit skipped: ${dev.reason}` };
	const audited = routes.slice(0, STOP_AUDIT_ROUTES);
	const engine = await import("../audit/engine.ts");
	const audit = deps.audit ?? engine.auditScreens;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<"late">((r) => {
		timer = setTimeout(() => r("late"), deps.deadlineMs ?? STOP_AUDIT_MS);
	});
	let report: AuditReport | "late";
	try {
		report = await Promise.race([
			audit({
				url: dev.url,
				routes: audited,
				viewports: [390, 1280],
				schemes: ["light"],
				reflow: false,
				tap: false,
				timeoutMs: 15_000,
				out: join(cwd, ".cache", "codeatlas-ui-audit", "stop"),
				cwd,
			}),
			late,
		]);
	} catch (e) {
		if (e instanceof engine.AuditSetupError) return { note: `audit skipped: ${e.message}` };
		throw e;
	} finally {
		clearTimeout(timer);
	}
	if (report === "late")
		return {
			note: `audit skipped: over ${(deps.deadlineMs ?? STOP_AUDIT_MS) / 1000} s on ${dev.url}`,
		};
	const failed = report.routes.filter((r) => !r.rendered);
	const errors = report.findings.filter((f) => f.severity === "error");
	if (!failed.length && !errors.length) {
		try {
			mkdirSync(join(cwd, ".codeatlas"), { recursive: true });
			writeFileSync(join(cwd, PASSED), `${JSON.stringify({ passed: print })}\n`);
		} catch {
			// a folder the hook cannot write to: the next stop audits again
		}
		return {};
	}
	const { formatAction } = await import("../audit/format.ts");
	const left = routes.length - audited.length;
	const more = left > 0 ? ` (${left} more changed routes not audited)` : "";
	return {
		block: `Audit of the routes this turn changed, on ${dev.url} at 390 and 1280 px, light${more}. Fix each error or answer it; \`codeatlas-ui audit ${audited.join(" ")}\` runs it again.\n\n${formatAction(report, 6000)}`,
	};
}
