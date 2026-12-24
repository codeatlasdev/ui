import { join } from "node:path";
import { OPT_IN_DETECTORS as OPT_IN } from "../../lib/testing/detectors/opt-in.ts";
import type { PartsData } from "../../lib/testing/parts.ts";
import { findDevUrl, toUrl } from "../dev-url.ts";
import { auditHint } from "../unreachable.ts";
import {
	type AuditOptions,
	AuditSetupError,
	auditScreens,
	DEFAULT_SCHEMES,
	DEFAULT_VIEWPORTS,
} from "./engine.ts";
import { exitCodeOf, formatJson, formatText } from "./format.ts";
import type { AuditDetectorName } from "./judge.ts";
import { formatSarif } from "./sarif.ts";
import { AUDIT_OPT_IN } from "./scheme-flash.ts";
import { loadSetup, parseHeaders, resolveSession } from "./session.ts";
import type { Scheme } from "./types.ts";

export const AUDIT_USAGE =
	"usage: codeatlas-ui audit [url] [routes...] [--viewports 360,390,768,1280,1920] [--schemes light,dark] [--detectors focus-return,painted-over,unreachable-content,scroll-jank] [--format text|json|sarif] [--baseline <file>] [--out <dir>] [--tap] [--timeout <seconds>] [--storage-state <file>] [--header 'Name: value']... [--login <script>] [--setup <file>] [--runtime-allow <text>]... [--chrome <path> | --cdp <address>]\n       codeatlas-ui audit compare <a/report.json> <b/report.json> [--json]";

export interface AuditArgs {
	url?: string;
	routes?: string[];
	viewports?: string;
	schemes?: string;
	format?: string;
	baseline?: string;
	out?: string;
	timeout?: string;
	json?: boolean;
	sarif?: boolean;
	/** Press a few buttons to check that focus stays on them. */
	tap?: boolean;
	/** A Playwright storage state file to start every page with. */
	storageState?: string;
	/** `Name: value` lines, one per `--header`. */
	headers?: string[];
	/** A module whose default export signs in once: `async (page, { url }) => {}`. */
	login?: string;
	setup?: string;
	/** `--cdp`: a running browser; `--chrome`: the executable to start (#2216). */
	cdp?: string;
	chrome?: string;
	/** Runtime findings whose message contains one of these are not reported, one per `--runtime-allow`. */
	runtimeAllow?: string[];
	/** `--detectors a,b`: opt-in detectors to run as well (#2122). */
	detectors?: string;
}

export interface AuditCommandIO {
	version: string;
	parts?: PartsData;
	cwd?: string;
	/** Replaces the Playwright launch (tests). */
	launch?: AuditOptions["launch"];
	stdout?: (text: string) => void;
	stderr?: (text: string) => void;
}

/** `codeatlas-ui audit`: prints the report and returns the exit code: 0 clean, 2 findings, 1 a route did not render or the audit could not run. */
export async function runAuditCommand(a: AuditArgs, io: AuditCommandIO): Promise<number> {
	const stdout = io.stdout ?? ((t: string) => process.stdout.write(`${t}\n`));
	const stderr = io.stderr ?? ((t: string) => process.stderr.write(`${t}\n`));
	const fail = (message: string) => {
		stderr(`audit: ${message}`);
		return 1;
	};
	const cwd = io.cwd ?? process.cwd();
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
			routes: a.routes ?? [],
			viewports,
			schemes: schemes as Scheme[] | undefined,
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
		return exitCodeOf(report);
	} catch (e) {
		if (e instanceof AuditSetupError) return fail(e.message);
		throw e;
	}
}
