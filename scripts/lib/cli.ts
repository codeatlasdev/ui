/**
 * The arguments of a repo command (#2169). Call `cli()` before anything with an effect: `--help` prints the usage and
 * exits 0, anything the command does not know exits 2 with the reason and the usage. `bun run release --help` used
 * to start a release. `tests/tooling/cli-contract.slow.ts` holds every package.json script to it.
 */
import { type ParseArgsOptionsConfig, parseArgs } from "node:util";

export interface CliSpec<O extends ParseArgsOptionsConfig> {
	/** Starts with `usage: bun run <name> …`; one line per form or option. */
	usage: string;
	options?: O;
	/** Fewest and most plain arguments. Default: none. */
	args?: readonly [number, number];
}

type Flags<O extends ParseArgsOptionsConfig> = ReturnType<
	typeof parseArgs<{ options: O; strict: true; allowPositionals: true }>
>["values"];

export type Parsed<O extends ParseArgsOptionsConfig> =
	| { flags: Flags<O>; args: string[] }
	| { help: true }
	| { error: string };

const wantsHelp = (argv: string[]) => argv.includes("--help") || argv.includes("-h");

/** What `argv` asks of the command, without printing or exiting. */
export function parseCli<const O extends ParseArgsOptionsConfig = {}>(
	spec: CliSpec<O>,
	argv: string[]
): Parsed<O> {
	if (wantsHelp(argv)) return { help: true };
	const [least, most] = spec.args ?? [0, 0];
	try {
		const { values, positionals } = parseArgs({
			args: argv,
			options: spec.options ?? ({} as O),
			strict: true,
			allowPositionals: true,
		});
		if (positionals.length < least) return { error: "missing argument" };
		if (positionals.length > most) return { error: `unexpected argument "${positionals[most]}"` };
		return { flags: { ...values } as Flags<O>, args: positionals };
	} catch (e) {
		// Node adds advice about `--` after the first sentence.
		return { error: (e as Error).message.split(/\. |\n/)[0] };
	}
}

/** Ends with 2, the code of a wrong argument: for a check `cli()` cannot make (the shape of a value). */
export function refuse(message: string): never {
	console.error(message);
	process.exit(2);
}

/** The parsed arguments, or the process ends: 0 after `--help`, 2 after a wrong argument. */
export function cli<const O extends ParseArgsOptionsConfig = {}>(
	spec: CliSpec<O>,
	argv = process.argv.slice(2)
): { flags: Flags<O>; args: string[] } {
	const parsed = parseCli(spec, argv);
	if ("help" in parsed) {
		console.log(spec.usage);
		process.exit(0);
	}
	if ("error" in parsed) {
		refuse(`${parsed.error}\n\n${spec.usage}`);
	}
	return parsed;
}

/** For a command that hands its arguments to another tool: only `--help` is its own. */
export function helpOnly(usage: string, argv = process.argv.slice(2)): string[] {
	if (!wantsHelp(argv)) return argv;
	console.log(usage);
	process.exit(0);
}
