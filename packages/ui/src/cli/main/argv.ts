// The command line of `codeatlas-ui`, parsed once against its command's spec (spec/): the command, its positional
// arguments and its flags. Pure, so every command module reads flags the same way and a test can build one.
import { nearest } from "../check/nearest.ts";
import { SPECS } from "./spec/index.ts";

export interface Argv {
	/** The first word: `init`, `check`, … (undefined when none was given). */
	cmd: string | undefined;
	/** The positional arguments after the command: neither a flag nor a flag's value. */
	args: string[];
	/** The value after `--<name>`, or undefined. */
	flag(name: string): string | undefined;
	/** Every value of a repeatable `--<name>` (`--header A --header B`), in order. */
	all(name: string): string[];
	/** Whether `--<name>` was passed. */
	has(name: string): boolean;
	/** The comma-separated value of `--<name>` as a list (empty items dropped). */
	list(name: string): string[] | undefined;
	/** What the command does not take, for the person: nothing may run while it is set. */
	problem?: string;
}

/** `dir <path>` needs a value, `agents [list]` may have one, `write` has none. */
type Takes = "value" | "optional" | "nothing";
const optionsOf = (cmd: string | undefined): Map<string, Takes> =>
	new Map(
		Object.keys(SPECS[cmd ?? ""]?.options ?? {}).map((spelled) => {
			const [name, value] = spelled.split(" ");
			return [name as string, !value ? "nothing" : value.startsWith("<") ? "value" : "optional"];
		})
	);

/** ` Did you mean --rules?`, or nothing when no name is close. */
export const didYouMean = (name: string, names: Iterable<string>, prefix = ""): string => {
	const [close] = nearest(name, names, 1);
	return close ? ` Did you mean ${prefix}${close}?` : "";
};

export function parseArgv(argv: string[]): Argv {
	const [cmd, ...rest] = argv;
	const options = optionsOf(cmd);
	const given: [name: string, value: string | undefined][] = [];
	const args: string[] = [];
	let problem: string | undefined;
	for (let i = 0; i < rest.length; i++) {
		const word = rest[i] as string;
		if (!word.startsWith("--")) {
			args.push(word);
			continue;
		}
		const eq = word.indexOf("=");
		const name = eq < 0 ? word.slice(2) : word.slice(2, eq);
		const takes = options.get(name);
		let value = eq < 0 ? undefined : word.slice(eq + 1);
		if (takes === undefined)
			problem ??= `unknown option --${name}.${didYouMean(name, options.keys(), "--")}`;
		else if (takes === "nothing" && value !== undefined) problem ??= `--${name} takes no value`;
		else if (takes !== "nothing" && value === undefined) {
			const next = rest[i + 1];
			if (next !== undefined && !next.startsWith("--")) value = rest[++i];
			else if (takes === "value") problem ??= `--${name} needs a value`;
		}
		given.push([name, value]);
	}
	if (args.length && SPECS[cmd ?? ""] && !SPECS[cmd ?? ""]?.args)
		problem ??= `unexpected argument "${args[0]}".${options.has("dir") ? ` The project directory is --dir ${args[0]}` : ""}`;
	const flag = (name: string) => given.find(([n]) => n === name)?.[1];
	return {
		cmd,
		args,
		flag,
		all: (name) => given.flatMap(([n, v]) => (n === name && v !== undefined ? [v] : [])),
		has: (name) => given.some(([n]) => n === name),
		list: (name) => flag(name)?.split(",").filter(Boolean),
		...(problem ? { problem } : {}),
	};
}

/** What a command needs from the binary that runs it. */
export interface CliContext {
	/** The package's dist/ directory: the manifests (components.json, parts.json) sit there. */
	dist: string;
}

/** One `codeatlas-ui <command>`: returns the exit code. */
export type Command = (a: Argv, ctx: CliContext) => number | Promise<number>;
