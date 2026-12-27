import { join } from "node:path";
import { OPT_IN_DETECTORS as OPT_IN } from "../../lib/testing/detectors/opt-in.ts";
import { findDevUrl, toUrl } from "../dev-url.ts";
import { LATER_RULES, laterNote } from "../later-rules.ts";
import { appRoutes } from "../routes-command.ts";
import { auditHint } from "../unreachable.ts";
import type { AuditArgs, AuditCommandIO } from "./command-types.ts";
import {
	type AuditOptions,
	AuditSetupError,
	auditScreens,
	DEFAULT_SCHEMES,
	DEFAULT_VIEWPORTS,
} from "./engine.ts";
import { exitCodeOf, formatText } from "./format.ts";
import { formatJson } from "./json.ts";
import type { AuditDetectorName } from "./judge.ts";
import { formatSarif } from "./sarif.ts";
import { AUDIT_OPT_IN } from "./scheme-flash.ts";
import { loadSetup, parseHeaders, resolveSession } from "./session.ts";
import type { Scheme } from "./types.ts";

export const AUDIT_USAGE =
	"usage: codeatlas-ui audit [url] [routes... | --all] [--viewports 360,390,768,1280,1920] [--schemes light,dark] [--browser chromium|webkit|both] [--detectors focus-return,painted-over,unreachable-content,scroll-jank] [--format text|json|sarif] [--baseline <file>] [--out <dir>] [--tap] [--timeout <seconds>] [--storage-state <file>] [--header 'Name: value']... [--login <script>] [--setup <file>] [--runtime-allow <text>]... [--chrome <path> | --cdp <address>]\n       codeatlas-ui audit compare <a/report.json> <b/report.json> [--json]";

/** `codeatlas-ui audit`: prints the report and returns the exit code: 0 clean, 2 findings, 1 a route did not render or the audit could not run. */
export async function runAuditCommand(a: AuditArgs, io: AuditCommandIO): Promise<number> {
	const stdout = io.stdout ?? ((t: string) => process.stdout.write(`${t}\n`));
	const stderr = io.stderr ?? ((t: string) => process.stderr.write(`${t}\n`));
	const fail = (message: string) => {
		stderr(`audit: ${message}`);
		return 1;
	};
	const cwd = io.cwd ?? process.cwd();
	let routes = a.routes ?? [];
	let skipped: string[] | undefined;
	if (a.all) {
		if (routes.length)
			return fail(
				`--all takes no routes. Run \`codeatlas-ui audit [url] --all\` for every static route, or \`codeatlas-ui audit [url] ${routes.join(" ")}\` for those`
			);
		const every = { skipped: [] as string[] };
		routes = appRoutes(cwd, false, undefined, every).routes;
		if (!routes.length)
			return fail(
				"--all found no static route: run it in the app's folder, a git repository with src/routes or src/pages"
			);
		skipped = [...new Set(every.skipped)].sort();
		stderr(`audit: ${routes.length} routes (--all)`);
		if (skipped.length)
			stderr(
				`audit: not audited, ${skipped.length} with no address of their own: ${skipped.join(", ")}\n  audit them by real addresses: codeatlas-ui audit [url] /orders/1 (not with --all)`
			);
	}
	let url = a.url && (toUrl(a.url) ?? a.url);
	if (!url) {
		const dev = findDevUrl(cwd);
		if (dev.url === null)
			return fail(`no URL given, and no dev server found: ${dev.reason}\n${AUDIT_USAGE}`);
		stderr(`audit: ${dev.url} (Atlas service ${dev.service})`);
		url = dev.url;
	}
	const format = a.format ?? (a.sarif ? "sarif" : a.json ? "json" : "text");
	if (format !== "text" && format !== "json" && format !== "sarif")
		return fail(`--format must be text, json or sarif, got "${format}"`);
	const list = (raw: string | undefined) =>
		raw
			?.split(",")
			.map((s) => s.trim())
			.filter(Boolean);
	const viewports = list(a.viewports)?.map(Number);
	if (viewports && (viewports.length === 0 || viewports.some((w) => !Number.isInteger(w))))
		return fail(
			`--viewports must be whole widths, comma separated (default ${DEFAULT_VIEWPORTS.join(",")})`
		);
	const schemes = list(a.schemes);
	if (schemes && (schemes.length === 0 || schemes.some((s) => s !== "light" && s !== "dark")))
		return fail(`--schemes must be light, dark or both (default ${DEFAULT_SCHEMES.join(",")})`);
	const browser = a.browser;
	if (browser && browser !== "chromium" && browser !== "webkit" && browser !== "both")
		return fail(`--browser must be chromium, webkit or both, got "${browser}"`);
	const named = list(a.detectors);
	const names: readonly string[] = [...OPT_IN, ...AUDIT_OPT_IN];
	const optIn = (d: string): d is AuditDetectorName => names.includes(d);
	const unknown = named?.filter((d) => !optIn(d));
	const detectors = named?.filter(optIn);
	if (unknown?.length)
		return fail(
			`--detectors takes the opt-in detectors (${names.join(", ")}), got "${unknown.join(", ")}"`
		);
	const seconds = a.timeout ? Number(a.timeout) : undefined;
	if (seconds !== undefined && !(seconds > 0))
		return fail("--timeout must be a positive number of seconds");
	try {
		const session = await resolveSession(
			{
				storageState: a.storageState,
				headers: a.headers?.length ? parseHeaders(a.headers) : undefined,
				login: a.login,
			},
			cwd
		);
		const report = await auditScreens({
			...(a.setup ? await loadSetup(a.setup, cwd) : {}),
			url,
			routes,
			skipped,
			viewports,
			schemes: schemes as Scheme[] | undefined,
			browser: browser as AuditOptions["browser"],
			baseline: a.baseline,
			out: a.out ?? join(cwd, ".cache", "codeatlas-ui-audit"),
			parts: io.parts,
			tap: a.tap,
			timeoutMs: seconds ? seconds * 1000 : undefined,
			runtimeAllow: a.runtimeAllow,
			detectors,
			session,
			cdp: a.cdp,
			chrome: a.chrome,
			cwd,
			launch: io.launch,
			log: (line) => stderr(line),
		});
		stdout(
			format === "json"
				? formatJson(report)
				: format === "sarif"
					? formatSarif(report, io.version)
					: formatText(report)
		);
		const hint = auditHint(report.routes, cwd);
		if (hint) stderr(hint);
		// `painted-over` and `unreachable-content` ran only when named before, so only then do they fail the run.
		const later = new Set(LATER_RULES);
		for (const rule of ["painted-over", "unreachable-content"] as const)
			if (!detectors?.includes(rule)) later.add(rule);
		if (a.strict) return exitCodeOf(report);
		const spared = report.findings.filter((f) => later.has(f.rule)).length;
		if (spared) stderr(laterNote(spared));
		return exitCodeOf(report, later);
	} catch (e) {
		if (e instanceof AuditSetupError) return fail(e.message);
		throw e;
	}
}
