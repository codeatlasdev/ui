import { join } from "node:path";
import type { PartsData } from "../../lib/testing/detectors/page.ts";
import { tempAuditDir } from "./command.ts";
import { AuditSetupError, auditScreens } from "./engine.ts";
import { exitCodeOf, formatAction } from "./format.ts";
import type { Scheme } from "./types.ts";

/** The most characters of findings `audit_screen` returns; the rest is in `report.json`. */
export const AUDIT_TEXT_CAP = 6000;
/** The most screenshot paths listed; the rest are in the same directory. */
const LISTED_PATHS = 12;

export interface AuditScreenInput {
	url: string;
	routes?: string[];
	viewports?: number[];
	schemes?: Scheme[];
}

export interface AuditScreenResult {
	text: string;
	/** The audit did not run or a route did not render: the answer is incomplete. */
	isError: boolean;
}

/** The MCP tool `audit_screen`: the engine of `codeatlas-ui audit` with the findings in action language and the screenshot paths. */
export async function auditScreen(
	input: AuditScreenInput,
	io: { parts?: PartsData; cwd?: string; out?: string; cap?: number } = {}
): Promise<AuditScreenResult> {
	const out = io.out ?? tempAuditDir();
	try {
		const report = await auditScreens({
			url: input.url,
			routes: input.routes,
			viewports: input.viewports,
			schemes: input.schemes,
			out,
			parts: io.parts,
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
