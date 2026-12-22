// What `codeatlas-ui` prints for help, written from the command table (spec/).
import { SPECS } from "./spec/index.ts";

const pad = (names: string[]) => Math.max(...names.map((n) => n.length)) + 2;
const width = pad(Object.keys(SPECS));

/** No command, `--help`: every command with its first sentence. tests/site/docs-commands.test.ts reads the names. */
export const HELP = `codeatlas-ui <command> [options]

${Object.entries(SPECS)
	.map(
		([name, { about }]) =>
			`  ${name.padEnd(width)}${/^.*?[.:](?= [A-Z]|$)/.exec(about)?.[0] ?? about}`
	)
	.join("\n")}

codeatlas-ui <command> --help   its options and exit codes
`;

/** `codeatlas-ui <command> --help`. */
export function commandHelp(name: string): string {
	const { about, args, options = {} } = SPECS[name] as (typeof SPECS)[string];
	const column = pad(Object.keys(options));
	return [
		`codeatlas-ui ${name}${args ? ` ${args}` : ""}${Object.keys(options).length ? " [options]" : ""}`,
		"",
		about,
		"",
		...Object.entries(options).map(([spelled, text]) => `  --${spelled.padEnd(column)}${text}`),
		"",
	].join("\n");
}
