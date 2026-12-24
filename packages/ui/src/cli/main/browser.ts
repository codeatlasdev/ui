// Commands that drive a browser: compare, audit (the app's Playwright, else an installed Chrome), routes (what to audit) and pick (opens
// the gallery).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PartsData } from "../../lib/testing/parts.ts";
import { runCompare } from "../compare.ts";
import { toUrl } from "../dev-url.ts";
import { parseIds, runPick } from "../pick.ts";
import { compareFailure } from "../unreachable.ts";
import type { Command } from "./argv.ts";

const fail = (text: string, code = 1) => {
	process.stderr.write(`${text}\n`);
	return code;
};

const compare: Command = (a) => {
	const [urlA, urlB] = a.args;
	const viewports = a.list("viewport")?.map(Number);
	const tolerance = a.flag("tolerance");
	if (
		!urlA ||
		!urlB ||
		viewports?.some((v) => !(v > 0)) ||
		(tolerance && !(Number(tolerance) >= 0))
	)
		return fail(
			"usage: codeatlas-ui compare <urlA> <urlB> [--selector <css,...>] [--viewport 390,1280] [--props <list>] [--tolerance <px>]",
			2
		);
	const from = toUrl(urlA) ?? urlA;
	return runCompare(from, toUrl(urlB) ?? urlB, {
		selectors: a.list("selector"),
		viewports,
		props: a.list("props"),
		tolerancePx: tolerance ? Number(tolerance) : undefined,
		json: a.has("json"),
	}).catch((e) => fail(compareFailure(e, from, process.cwd()), 2));
};

const audit: Command = async (a, { dist }) => {
	if (a.args[0] === "compare") {
		const { runAuditCompare } = await import("../audit/compare-reports.ts");
		return runAuditCompare([...a.args.slice(1), ...(a.has("json") ? ["--json"] : [])]);
	}
	const readDist = (file: string): unknown =>
		existsSync(join(dist, file)) ? JSON.parse(readFileSync(join(dist, file), "utf8")) : undefined;
	const components = readDist("components.json");
	const version =
		components && typeof components === "object" && "version" in components
			? String(components.version)
			: "0.0.0";
	// Lazy: only `audit` needs the engine and a browser.
	const { runAuditCommand } = await import("../audit/command.ts");
	// No URL first (`audit /orders`): the dev server Atlas runs for this app (#1810).
	const hasUrl = toUrl(a.args[0] ?? "") !== null;
	return runAuditCommand(
		{
			url: hasUrl ? a.args[0] : undefined,
			routes: a.args.slice(hasUrl ? 1 : 0),
			all: a.has("all"),
			viewports: a.flag("viewports"),
			schemes: a.flag("schemes"),
			browser: a.flag("browser"),
			format: a.flag("format"),
			baseline: a.flag("baseline"),
			out: a.flag("out"),
			timeout: a.flag("timeout"),
			json: a.has("json"),
			sarif: a.has("sarif"),
			tap: a.has("tap"),
			storageState: a.flag("storage-state"),
			headers: a.all("header"),
			login: a.flag("login"),
			setup: a.flag("setup"),
			cdp: a.flag("cdp"),
			chrome: a.flag("chrome"),
			runtimeAllow: a.all("runtime-allow"),
			detectors: a.flag("detectors"),
			strict: a.has("strict"),
		},
		// parts.json is written by our own build from the PartsData shape.
		{ version, parts: readDist("parts.json") as PartsData | undefined }
	);
};

const pick: Command = async (a) => {
	const ids = a.args.length ? parseIds(a.args.join(",")) : [];
	if (!ids) return fail("pick: ids must be catalog numbers such as 12, 012 or #012");
	const seconds = Number(a.flag("timeout") ?? 600);
	if (!(seconds > 0)) return fail("pick: --timeout must be a positive number of seconds");
	const abort = new AbortController();
	process.once("SIGINT", () => abort.abort());
	try {
		const gallery = a.flag("url");
		await runPick({
			gallery: gallery && (toUrl(gallery) ?? gallery),
			ids,
			timeoutMs: seconds * 1000,
			signal: abort.signal,
		});
		return 0;
	} catch (e) {
		return fail(e instanceof Error ? e.message : String(e));
	}
};

const routes: Command = async (a) => {
	const { routesCommand } = await import("../routes-command.ts");
	return routesCommand(
		{ dir: a.flag("dir"), changed: a.has("changed"), json: a.has("json") },
		{ out: (t) => process.stdout.write(`${t}\n`), err: (t) => process.stderr.write(`${t}\n`) }
	);
};

export const BROWSER_COMMANDS = { compare, audit, routes, pick } satisfies Record<string, Command>;
