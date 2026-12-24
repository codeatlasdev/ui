// What the detectors found on one visit, as findings of its route, state, width and scheme.
import type { Finding } from "../../lib/testing/detectors.ts";
import type { AuditBrowserPage } from "./browser.ts";
import { describeInPage } from "./describe.ts";
import { explained } from "./judge.ts";
import type { AuditFinding } from "./types.ts";
import type { Visit } from "./visit.ts";

export async function described(
	page: AuditBrowserPage,
	detected: readonly Finding[],
	v: Visit,
	viewport: { width: number; height: number }
): Promise<AuditFinding[]> {
	const on = await page.evaluate(
		describeInPage,
		detected.map((d) => d.selector ?? "")
	);
	return detected.map((d, i): AuditFinding => {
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
}
