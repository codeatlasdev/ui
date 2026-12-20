// `codeatlas-ui <command>`: parse the command line, run the command, return its exit code. The binary
// (bin/codeatlas-ui.ts) is a shim over this; a command lives in the module of its group.
import { type CliContext, type Command, parseArgv } from "./argv.ts";
import { BROWSER_COMMANDS } from "./browser.ts";
import { CODE_COMMANDS } from "./code.ts";
import { HELP } from "./help.ts";
import { PROJECT_COMMANDS } from "./project.ts";

const COMMANDS: Record<string, Command> = {
	...PROJECT_COMMANDS,
	...CODE_COMMANDS,
	...BROWSER_COMMANDS,
};

/** Every command name the binary answers to. */
export const COMMAND_NAMES = Object.keys(COMMANDS);

export async function run(argv: string[], ctx: CliContext): Promise<number> {
	const a = parseArgv(argv);
	const command = a.cmd === undefined ? undefined : COMMANDS[a.cmd];
	if (command) return command(a, ctx);
	process.stdout.write(HELP);
	return a.cmd === "--help" || a.cmd === "-h" || !a.cmd ? 0 : 1;
}
