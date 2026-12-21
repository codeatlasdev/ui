// The command line of `codeatlas-ui`, parsed once: the command, its positional arguments and its flags.
// Pure, so every command module reads flags the same way and a test can build one without a process.

/** Flags followed by a value (`--dir <path>`): the value is not a positional argument. */
const VALUE_FLAGS = [
	"rules",
	"dir",
	"profile",
	"map",
	"with",
	"from",
	"to",
	"report",
	"selector",
	"viewport",
	"props",
	"tolerance",
	"theme",
	"tokens",
	"mark",
	"out",
	"base",
	"manifest",
	"name",
	"short-name",
	"format",
	"emit",
	"agents",
	"url",
	"timeout",
	"viewports",
	"schemes",
	"baseline",
	"header",
	"storage-state",
	"login",
	"ack",
	"runtime-allow",
	"detectors",
];

export interface Argv {
	/** The first word: `init`, `check`, … (undefined when none was given). */
	cmd: string | undefined;
	/** Everything after the command, flags included. */
	rest: string[];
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
}

export function parseArgv(argv: string[]): Argv {
	const [cmd, ...rest] = argv;
	const flag = (name: string) => {
		const i = rest.indexOf(`--${name}`);
		return i >= 0 ? rest[i + 1] : undefined;
	};
	const isFlagValue = (i: number) => VALUE_FLAGS.some((f) => rest[i - 1] === `--${f}`);
	return {
		cmd,
		rest,
		args: rest.filter((a, i) => !a.startsWith("--") && !isFlagValue(i)),
		flag,
		all: (name) =>
			rest.flatMap((a, i) =>
				a === `--${name}` && i + 1 < rest.length ? [rest[i + 1] as string] : []
			),
		has: (name) => rest.includes(`--${name}`),
		list: (name) => flag(name)?.split(",").filter(Boolean),
	};
}

/** What a command needs from the binary that runs it. */
export interface CliContext {
	/** The package's dist/ directory: the manifests (components.json, parts.json) sit there. */
	dist: string;
}

/** One `codeatlas-ui <command>`: returns the exit code. */
export type Command = (a: Argv, ctx: CliContext) => number | Promise<number>;
