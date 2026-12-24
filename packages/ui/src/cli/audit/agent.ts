import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PartsData } from "../../lib/testing/parts.ts";
import { findDevUrl } from "../dev-url.ts";
import { type AuditOptions, AuditSetupError, auditScreens } from "./engine.ts";
import { exitCodeOf, formatAction } from "./format.ts";
import type { AuditDetectorName } from "./judge.ts";
import { loadSetup, resolveSession } from "./session.ts";
import type { Scheme } from "./types.ts";

/** The most characters of findings `audit_screen` returns; the rest is in `report.json`. */
export const AUDIT_TEXT_CAP = 6000;
/** The most screenshot paths listed; the rest are in the same directory. */
const LISTED_PATHS = 12;

export interface AuditScreenInput {
	/** The dev server; absent: the one Atlas runs for the project (#1810). */
	url?: string;
	routes?: string[];
	viewports?: number[];
	schemes?: Scheme[];
	/** Routes behind a login: a storage state file, extra headers, a login module (paths against the project). */
	storageState?: string;
	headers?: Record<string, string>;
	login?: string;
	/** A module with `init(page)` and `states` (`AuditSetup`, #2664), a path against the project. */
	setup?: string;
	/** Attach to a running browser, or the executable to start (#2216). */
	cdp?: string;
	chrome?: string;
	/** The engine to run in; `webkit` and `both` need Playwright's WebKit (#2662). */
	browser?: "chromium" | "webkit" | "both";
	/** Runtime findings whose message contains one of these are not reported. */
	runtimeAllow?: string[];
	/** Opt-in detectors to run as well (#2122). */
	detectors?: AuditDetectorName[];
	/** Press a few buttons to check that focus stays on them (#2658). */
	tap?: boolean;
}

export interface AuditScreenResult {
	text: string;
	/** The audit did not run or a route did not render: the answer is incomplete. */
	isError: boolean;
}

/** The MCP tool `audit_screen`: the engine of `codeatlas-ui audit` with the findings in action language and the screenshot paths. */
export async function auditScreen(
	input: AuditScreenInput,
	io: {
		parts?: PartsData;
		cwd?: string;
		out?: string;
		cap?: number;
		launch?: AuditOptions["launch"];
	} = {}
): Promise<AuditScreenResult> {
	const out = io.out ?? mkdtempSync(join(tmpdir(), "ca-ui-audit-"));
	const cwd = io.cwd ?? process.cwd();
	const dev = input.url ? { url: input.url } : findDevUrl(cwd);
	if (dev.url === null)
		return {
			text: `audit_screen: no url given, and no dev server found: ${dev.reason}`,
			isError: true,
		};
	try {
		const session = await resolveSession(input, cwd);
		const setup = input.setup ? await loadSetup(input.setup, cwd) : {};
		const report = await auditScreens({
			...setup,
			launch: io.launch,
			url: dev.url,
			routes: input.routes,
			viewports: input.viewports,
			schemes: input.schemes,
			browser: input.browser,
			out,
			parts: io.parts,
			session,
			runtimeAllow: input.runtimeAllow,
			detectors: input.detectors,
			tap: input.tap,
			cdp: input.cdp,
			chrome: input.chrome,
			cwd: io.cwd,
		});
		const paths = report.routes.flatMap((r) => r.captures.flatMap((c) => [c.top, c.end]));
		const listed = paths.slice(0, LISTED_PATHS);
		const text = [
			formatAction(report, io.cap ?? AUDIT_TEXT_CAP),
			paths.length
				? `Screenshots (top and end of each width and scheme):\n${listed.join("\n")}${paths.length > listed.length ? `\n… ${paths.length - listed.length} more in ${out}` : ""}`
				: "",
			`Full report: ${join(out, "report.json")}`,
		]
			.filter(Boolean)
			.join("\n\n");
		return { text, isError: exitCodeOf(report) === 1 };
	} catch (e) {
		if (e instanceof AuditSetupError) return { text: `audit_screen: ${e.message}`, isError: true };
		throw e;
	}
}
