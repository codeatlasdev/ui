/**
 * The one ratchet (#1690): a count per file that may only go down. A file without a ceiling is held to `limitOf(file)`;
 * a file with one may not grow past it; `--update` lowers every ceiling to the current count and drops the files that
 * now fit, and never raises one (raising is the owner's call). `lint:size` (lines) and `lint:literals` (written-out
 * values) are two measures on this engine.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cli } from "../lib/cli.ts";

export interface Measure {
	/** What is counted, for messages: "lines", "literal values". */
	unit: string;
	/** The most a file without a ceiling may have. */
	limitOf: (file: string) => number;
	/** How to get under the limit, for messages. */
	fix: string;
	/** The command that checks; with `--update` it lowers the ceilings. */
	command: string;
}

/** One message per file over its limit or ceiling, and per ceiling that no longer matches the tree. */
export function checkCeilings(
	now: Record<string, number>,
	ceiling: Record<string, number>,
	m: Measure
): string[] {
	const out: string[] = [];
	for (const [file, n] of Object.entries(now)) {
		const max = ceiling[file];
		if (max === undefined && n > m.limitOf(file))
			out.push(`${file}: ${n} ${m.unit}, a new file holds at most ${m.limitOf(file)}: ${m.fix}`);
		else if (max !== undefined && n > max)
			out.push(
				`${file}: ${n} ${m.unit}, ceiling ${max}: ${m.fix} (raising a ceiling is the owner's call)`
			);
	}
	for (const [file, max] of Object.entries(ceiling)) {
		const n = now[file];
		if (n === undefined)
			out.push(`${file}: gone or no longer counted: run \`${m.command} --update\``);
		else if (n < max)
			out.push(
				`${file}: ${n} ${m.unit}, ceiling ${max}: run \`${m.command} --update\` to lower it`
			);
	}
	return out;
}

/** Each ceiling lowered to the current count; files that fit their limit, or are gone, are dropped. */
export function lowerCeilings(
	now: Record<string, number>,
	ceiling: Record<string, number>,
	limitOf: (file: string) => number
): Record<string, number> {
	const out: Record<string, number> = {};
	for (const [file, max] of Object.entries(ceiling)) {
		const n = now[file];
		if (n !== undefined && n > limitOf(file)) out[file] = Math.min(max, n);
	}
	return out;
}

/** Runs a ratchet as a command: `--update` lowers, then the check prints and sets the exit code. */
export async function runRatchet(
	file: string,
	measure: () => Record<string, number> | Promise<Record<string, number>>,
	m: Measure,
	tag: string
): Promise<void> {
	const { flags } = cli({
		usage: `usage: ${m.command}            ${m.unit} per file against their ceilings
       ${m.command} --update   lower the ceilings to the current counts (never raises one)`,
		options: { update: { type: "boolean" } },
	});
	const now = await measure();
	const read = (): Record<string, number> => JSON.parse(readFileSync(file, "utf8"));
	if (flags.update) {
		const lowered = lowerCeilings(now, read(), m.limitOf);
		const sorted = Object.fromEntries(
			Object.entries(lowered).sort(([a], [b]) => a.localeCompare(b))
		);
		writeFileSync(file, `${JSON.stringify(sorted, null, "\t")}\n`);
		console.log(
			`${tag}: ${Object.keys(sorted).length} ceilings, lowered to the current counts (never raised)`
		);
	}
	const problems = checkCeilings(now, read(), m);
	for (const p of problems) console.error(`[${tag}] ${p}`);
	if (problems.length) {
		console.error(`\n${problems.length} ${tag} violation(s)`);
		process.exit(1);
	}
	console.log(`${tag}: ok (${Object.keys(now).length} files)`);
}
