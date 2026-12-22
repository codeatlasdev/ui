import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { addIgnored, ignoredLines, ignoredInPage } from "../../src/cli/audit/ignored.ts";
import type { AuditReport, IgnoredReport } from "../../src/cli/audit/types.ts";
import { layoutFromDataRect } from "../_helpers/data-rect.ts";

GlobalRegistrator.register();
layoutFromDataRect();
afterAll(() => GlobalRegistrator.unregister());

const { detect } = await import("../../src/lib/testing/detectors.ts");
const { measureEmptiness } = await import("../../src/lib/testing/alive.ts");
const { auditLayout } = await import("../../src/lib/testing/layout-audit.ts");

afterEach(() => {
	document.body.replaceChildren();
	document.body.removeAttribute("data-ca-audit-ignore");
	Reflect.deleteProperty(window, "__caIgnored");
});

// Two in-flow siblings on top of each other; `mark` is the attribute of the second (the floating help button).
const overlap = (mark = "") =>
	(document.body.innerHTML = `<main data-r="0 0 900 600"><section data-r="0 0 900 600">
		<p style="opacity:1;float:none" data-r="0 0 300 40">Orders of the week</p>
		<div style="opacity:1;float:none" data-r="0 10 300 40" ${mark}>Help</div></section></main>`);
const found = async () =>
	(await detect(window, { only: ["sibling-overlap"] })).map((f) => f.message);

describe("data-ca-audit-ignore (#2191)", () => {
	it("drops the finding it names, by rule or by `overlap`, and keeps the reason", async () => {
		overlap();
		expect(await found()).toHaveLength(1);
		for (const rule of ["sibling-overlap", "overlap", "gutter, sibling-overlap"]) {
			overlap(`data-ca-audit-ignore="${rule}: the help button floats on purpose"`);
			expect(await found(), rule).toEqual([]);
			expect(ignoredInPage()).toMatchObject([
				{ detector: "sibling-overlap", reason: "the help button floats on purpose" },
			]);
		}
	});

	it("does not hide another rule, nor a finding elsewhere", async () => {
		overlap('data-ca-audit-ignore="gutter: full bleed"');
		expect(await found()).toHaveLength(1);
		overlap();
		document
			.querySelector("main")
			?.insertAdjacentHTML("beforeend", '<i data-ca-audit-ignore="overlap: elsewhere">x</i>');
		expect(await found()).toHaveLength(1);
		expect(ignoredInPage()).toEqual([]);
	});

	it("without a reason the finding stays and says what is missing", async () => {
		for (const mark of ["sibling-overlap", "sibling-overlap: "]) {
			overlap(`data-ca-audit-ignore="${mark}"`);
			const [message] = await found();
			expect(message).toContain('gives no reason: write "sibling-overlap: why"');
		}
	});

	it("excuses a finding of the whole page on body or main", async () => {
		Object.defineProperty(window, "innerWidth", { value: 1280, configurable: true });
		document.body.innerHTML = `<main data-r="0 0 1280 800"><p style="opacity:1" data-r="0 0 200 20">Hi</p></main>`;
		expect(await measureEmptiness(window)).toHaveLength(1);
		document.body.setAttribute("data-ca-audit-ignore", "dead-area: a kiosk idle screen");
		expect(await measureEmptiness(window)).toEqual([]);
	});

	it("auditLayout honours it next to the app's own list", () => {
		const lines = (mark: string) => {
			document.body.innerHTML = `<main data-r="0 0 900 600"><button style="opacity:1" data-r="0 0 300 40">Export</button>
				<button style="opacity:1" data-r="0 10 300 40" ${mark}>Help</button></main>`;
			return auditLayout({ intentional: ".nothing" }).filter((l) => l.startsWith("overlap"));
		};
		expect(lines("")).toHaveLength(1);
		expect(lines('data-ca-audit-ignore="overlap: floats on purpose"')).toEqual([]);
	});

	it("the report counts each exception once per route, with its reason", () => {
		const ignored: IgnoredReport[] = [];
		const one = { detector: "sibling-overlap", selector: "#help", message: "m", reason: "floats" };
		addIgnored(ignored, one);
		addIgnored(ignored, one);
		const report = { routes: [{ route: "/orders", ignored }] } as unknown as AuditReport;
		expect(ignoredLines(report)).toEqual([
			"1 excused in the markup (data-ca-audit-ignore):",
			"  /orders  sibling-overlap  #help: floats",
		]);
	});
});
