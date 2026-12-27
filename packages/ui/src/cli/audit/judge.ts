// What one audit visit runs on the page (split from engine.ts): every detector of `detect` but the tap pass (its own
// step), the detectors of `detectPage` but reflow (a visit of its own) and `part-override` without `parts.json`, and
// `painted-over` and the other opt-in detectors `--detectors` names (#2122, #2126). The craft detectors and the two measures of emptiness all run.
import { getRule as anyRule } from "../../lib/rules/all.ts";
import { explain, findingFrom, getRule, type Rule } from "../../lib/rules/index.ts";
import { measureEmptiness } from "../../lib/testing/alive.ts";
import type { RuntimeObserver } from "../../lib/testing/audit-runtime.ts";
import { DETECTORS, detect, type Finding } from "../../lib/testing/detectors.ts";
import { CRAFT_DETECTORS } from "../../lib/testing/detectors/craft-defaults.ts";
import { detectCraft } from "../../lib/testing/detectors/craft.ts";
import { iconOffCenterInPage } from "../../lib/testing/detectors/icon-off-center.ts";
import { detectOptIn, type OptInDetectorName } from "../../lib/testing/detectors/opt-in.ts";
import { detectPage, PAGE_DETECTORS, type PageLike } from "../../lib/testing/detectors/page.ts";
import { stylesheetInPage } from "../../lib/testing/detectors/stylesheet.ts";
import type { PartsData } from "../../lib/testing/parts.ts";
import { REFLOW_WIDTH } from "../../lib/testing/viewports.ts";
import type { AuditBrowserPage } from "./browser.ts";
import { collapsedCheck } from "./collapsed.ts";
import { unmeasuredNote } from "./notes.ts";
import type { AUDIT_OPT_IN } from "./scheme-flash.ts";
import { tapCheck } from "./tap.ts";

export type { OptInDetectorName };
/** What `--detectors` takes: the opt-in detectors of the page, and those the audit runs itself. */
export type AuditDetectorName = OptInDetectorName | (typeof AUDIT_OPT_IN)[number];

/** What `contrast-text` counted and did not judge (#2416). */
const unmeasuredInPage = () => (window as unknown as { __caUnmeasured?: number }).__caUnmeasured;

const isPageDetector = (d: AuditDetectorName): d is OptInDetectorName => d !== "scheme-flash";

const NO_TAP = DETECTORS.filter((d) => d !== "focus-after-tap");

/** The `detectPage` detectors a visit runs. */
export const visitPageDetectors = (o: { parts?: PartsData }) =>
	PAGE_DETECTORS.filter((d) => d !== "reflow" && (d !== "part-override" || !!o.parts));

/** The one finding of a page whose components came without the global stylesheet, else nothing. */
const unstyled = async (page: PageLike) =>
	((await page.evaluate(stylesheetInPage)) as Finding[] | undefined) ?? [];

/**
 * Every finding of `detect`, `detectCraft`, `detectPage` and the named opt-in detectors on the page as it is. What
 * could not be measured goes to `notes`.
 */
async function judgePage(
	page: PageLike,
	o: { parts?: PartsData; detectors?: readonly AuditDetectorName[] },
	notes: string[]
): Promise<Finding[]> {
	const found = [
		...(await detect(page, { only: NO_TAP })),
		...(await detectCraft(page, { only: [...CRAFT_DETECTORS] })),
		...(await measureEmptiness(page)),
		...(await detectPage(page, { only: visitPageDetectors(o), parts: o.parts })),
		// `painted-over` runs on every visit: text drawn over text or a button is broken on any page (#2803).
		...(await detectOptIn(page, {
			only: ["painted-over", ...(o.detectors ?? []).filter(isPageDetector)],
		})),
		// After `detect`, which installs the selector it names a control with (#3077).
		...((await page.evaluate(iconOffCenterInPage)) as Finding[]),
	];
	const unmeasured = Number(await page.evaluate(unmeasuredInPage));
	if (unmeasured > 0) notes.push(unmeasuredNote(unmeasured));
	return found;
}

/** Every finding of one visit. */
export async function judgeVisit(
	page: AuditBrowserPage,
	o: Parameters<typeof judgePage>[1] & {
		reflow?: number | false;
		reflowOnly: boolean;
		tap?: boolean;
	},
	notes: string[],
	runtime: Pick<RuntimeObserver, "findings"> | null
): Promise<Finding[]> {
	// Without the global stylesheet every layout finding follows from that one: it is said alone, with the errors of the code.
	const bare = await unstyled(page);
	if (bare.length) return [...bare, ...(runtime?.findings() ?? [])];
	if (o.reflowOnly)
		return detectPage(page, { only: ["reflow"], reflowWidth: o.reflow || REFLOW_WIDTH });
	return [
		...(await judgePage(page, o, notes)),
		...(await collapsedCheck(page)),
		...(runtime?.findings() ?? []), // before the tap check: a request it stops is not the app's failure
		...(o.tap ? await tapCheck(page, notes) : []),
	];
}

/**
 * A finding with its rule. `global-stylesheet` and `icon-off-center` (the measured side of `icon-child`, #3077) are
 * reported by the audit alone, so no browser bundle carries their text.
 */
export const explained = (d: Finding) =>
	d.detector === "global-stylesheet"
		? findingFrom(getRule(d.detector) as Rule, d.message, { selector: d.selector })
		: d.detector === "icon-off-center"
			? findingFrom(anyRule("icon-child") as Rule, d.message, { selector: d.selector })
			: explain(d);
