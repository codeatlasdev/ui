// `codeatlas-ui <command>`: parse the command line, run the command, return its exit code. The binary
// (bin/codeatlas-ui.ts) is a shim over this; a command lives in the module of its group.
import { type CliContext, type Command, didYouMean, parseArgv } from "./argv.ts";
import { BROWSER_COMMANDS } from "./browser.ts";
import { CODE_COMMANDS } from "./code.ts";
import { commandHelp, HELP } from "./help.ts";
import { PROJECT_COMMANDS } from "./project.ts";
import { SPECS } from "./spec/index.ts";
import { TEMPLATE_COMMANDS } from "./template.ts";

const COMMANDS: Record<string, Command> = {
	...PROJECT_COMMANDS,
	...TEMPLATE_COMMANDS,
	...CODE_COMMANDS,
	...BROWSER_COMMANDS,
};

/** Every command name the binary answers to. */
export const COMMAND_NAMES = Object.keys(COMMANDS);

const isHelp = (word: string | undefined) => word === "--help" || word === "-h";

/** Help and a wrong command line end here, before a command runs, with the code the command has for "could not run". */
export async function run(argv: string[], ctx: CliContext): Promise<number> {
	const [name] = argv;
	if (name === undefined || isHelp(name)) {
		process.stdout.write(HELP);
		return 0;
	}
	const command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
	if (!command) {
		process.stderr.write(
			`unknown command "${name}".${didYouMean(name, COMMAND_NAMES)}\nCommands: ${COMMAND_NAMES.join(", ")}\n`
		);
		return 1;
	}
	if (argv.some(isHelp)) {
		process.stdout.write(commandHelp(name));
		return 0;
	}
	const a = parseArgv(argv);
	if (a.problem) {
		process.stderr.write(`${name}: ${a.problem}\nOptions: codeatlas-ui ${name} --help\n`);
		return SPECS[name]?.cannotRun ?? 1;
	}
	return command(a, ctx);
}
