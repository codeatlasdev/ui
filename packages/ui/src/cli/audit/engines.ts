/** The browser engines of one run (`--browser`, #2662): opening them, and one finding where both see the same. */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { AuditBrowser } from "./browser.ts";
import type { AuditOptions } from "./engine.ts";
import { openAuditBrowser } from "./open-browser.ts";
import type { AuditFinding, Engine } from "./types.ts";

export async function openEngines(o: AuditOptions, out: string, log: (line: string) => void) {
	const names: Engine[] = o.browser === "both" ? ["chromium", "webkit"] : [o.browser ?? "chromium"];
	const list: { name: Engine; browser: AuditBrowser; out: string }[] = [];
	const close = () => Promise.all(list.map((e) => e.browser.close()));
	try {
		for (const name of names) {
			// Screenshots of two engines have the same file names: each gets a folder.
			const dir = names.length > 1 ? join(out, name) : out;
			list.push({ name, browser: await openAuditBrowser(o, log, name), out: dir });
		}
	} catch (e) {
		await close();
		throw e;
	}
	for (const e of list) mkdirSync(e.out, { recursive: true });
	return {
		list,
		close,
		/** Set when the run is not Chromium alone: the report names them. */
		named: o.browser && o.browser !== "chromium" ? names : undefined,
	};
}

/** Adds `found` to `into`; the same finding at the same width and scheme in another engine is tagged, not repeated. */
export function mergeFindings(
	into: AuditFinding[],
	found: readonly AuditFinding[],
	engine: Engine,
	seen: Map<string, AuditFinding>
): void {
	for (const f of found) {
		const key = `${f.rule}|${f.selector}|${f.measured}|${f.viewport.width}|${f.scheme}`;
		const same = seen.get(key);
		if (!same) {
			f.browsers = [engine];
			seen.set(key, f);
			into.push(f);
		} else if (!same.browsers?.includes(engine)) same.browsers?.push(engine);
	}
}
