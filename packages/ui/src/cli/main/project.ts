// Commands that set up or inspect a project: init, doctor, theme, tokens, brand. The heavy ones (brand renders
// with a native binary, tokens export and theme check load the theme) are imported only when they run.
import { resolve } from "node:path";
import { agentJson } from "../agents/doctor-json.ts";
import { runAgentsDoctor } from "../agents/doctor.ts";
import { loadSheetOf } from "../check/load-catalog.ts";
import { runDoctor } from "../doctor.ts";
import { init as runInit } from "../init.ts";
import { runTokensImport } from "../tokens-import.ts";
import type { Argv, Command } from "./argv.ts";

const dirOf = (a: Argv) => resolve(a.flag("dir") ?? process.cwd());
const usage = (text: string) => {
	process.stderr.write(`${text}\n`);
	return 1;
};

const printJson = (value: unknown) => process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);

const init: Command = (a) => {
	// `--agents` alone means every agent found; a list names them.
	return runInit(dirOf(a), {
		write: a.has("write"),
		with: a.list("with"),
		agents: a.has("agents") ? (a.list("agents") ?? ["auto"]) : undefined,
	})
		? 0
		: 1;
};

const doctor: Command = (a, { dist }) => {
	// The report instead of its lines.
	const json = a.has("json");
	const log = json ? () => {} : console.log;
	if (a.has("agents")) {
		const { reports, code } = runAgentsDoctor(dirOf(a), { log });
		if (json) printJson({ agents: reports.map(agentJson) });
		return code;
	}
	try {
		const { findings, code } = runDoctor(dirOf(a), {
			log,
			fix: a.has("fix"),
			sheetOf: loadSheetOf(dist),
			profile: a.flag("profile"),
		});
		if (json) printJson({ findings });
		return code;
	} catch (e) {
		// A wrong `--profile` or `ui-guard.config.json`: the message names the entry.
		return usage(e instanceof Error ? e.message : String(e));
	}
};

const theme: Command = async (a) => {
	if (a.args[0] !== "check")
		return usage(
			"usage: codeatlas-ui theme check [--theme <file>] [--tokens <json>] [--dir <path>]"
		);
	// Lazy: it loads the app's theme module; every other command starts without it.
	const { runThemeCheck } = await import("../theme-check.ts");
	return runThemeCheck(dirOf(a), {
		theme: a.flag("theme"),
		tokens: a.flag("tokens"),
		json: a.has("json"),
	});
};

const tokens: Command = async (a) => {
	const [sub, input] = a.args;
	if (sub === "export") {
		// Lazy: it loads the app's theme and brand modules; every other command starts without them.
		const { runTokensExport } = await import("../tokens-export.ts");
		return runTokensExport(dirOf(a), {
			format: a.flag("format"),
			theme: a.flag("theme"),
			brand: a.flag("brand"),
			out: a.flag("out"),
			check: a.has("check"),
		});
	}
	if (sub !== "import" || !input)
		return usage(
			"usage: codeatlas-ui tokens import <css|json> [--map <json>] [--out <file>] [--force] [--strict]\n       codeatlas-ui tokens export --format dart [--theme <file>] [--brand <file>] [--out <file>] [--check]"
		);
	return runTokensImport(input, {
		map: a.flag("map"),
		out: a.flag("out"),
		force: a.has("force"),
		strict: a.has("strict"),
		cwd: dirOf(a),
	});
};

const brand: Command = async (a) => {
	// Lazy: only `brand` needs the renderer (native resvg); init/migrate start without it.
	const { runBrandCommand } = await import("../brand.ts");
	return runBrandCommand(dirOf(a), {
		theme: a.flag("theme"),
		mark: a.flag("mark"),
		outDir: a.flag("out"),
		base: a.flag("base"),
		manifestFile: a.flag("manifest"),
		name: a.flag("name"),
		shortName: a.flag("short-name"),
	});
};

export const PROJECT_COMMANDS = { init, doctor, theme, tokens, brand } satisfies Record<
	string,
	Command
>;
