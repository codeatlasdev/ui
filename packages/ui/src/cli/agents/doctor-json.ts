import type { AgentReport } from "./doctor.ts";
import type { Entry } from "./index.ts";

const entry = ({ op, status, reason }: Entry) => ({ path: op.path, status, reason });

/** One agent of `doctor --agents --json`: what the text says, without the contents `init` would write. */
export const agentJson = ({ agent, installed, version, stale, notes, trust }: AgentReport) => ({
	agent,
	installed,
	version,
	stale: installed ? stale.map(entry) : [],
	notes: notes.map(entry),
	trust,
});
