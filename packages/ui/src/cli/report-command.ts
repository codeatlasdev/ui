// The `gh` command of a drafted issue, quoted for the shell it will be pasted into.
import { REPO } from "./agent-guide.ts";

export interface GhCommands {
	command: string;
	/** On Windows only: the same as `command`, for PowerShell. */
	powershell?: string;
}

/** POSIX single-quote escaping. */
const sh = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`;

/** PowerShell single-quote escaping: the curly quotes close a string there too. */
const ps = (s: string) => `'${s.replace(/['\u2018-\u201b]/g, "$&$&")}'`;

export function ghCommands(
	title: string,
	labels: string,
	body: string,
	platform: string = process.platform
): GhCommands {
	const create = `gh issue create --repo ${REPO} --title`;
	const command = `${create} ${sh(title)} --label ${sh(labels)} --body ${sh(body)}`;
	if (platform !== "win32") return { command };
	// The body goes through a pipe: Windows PowerShell 5 drops the double quotes of a native argument.
	return {
		command,
		powershell: `${ps(body)} | ${create} ${ps(title)} --label ${ps(labels)} --body-file -`,
	};
}
