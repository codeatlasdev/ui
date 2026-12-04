/** The rows of the "Tables on a phone" comparison: the agent flags of `codeatlas-ui init`, as on the agents page. */
export const ROWS: readonly (readonly [string, string])[] = [
	["--agents auto", "Wires the agents it finds in the project, on PATH and in your home."],
	["--agents claude,codex", "Wires exactly those agents, found or not."],
	["--write", "Writes the files; without it the command only prints what it would change."],
];
