/**
 * `codeatlas-ui doctor --agents`: per coding agent, whether `init --agents` was run here, at which version, and what
 * is stale. It runs the same plan as `init` and compares it with the disk (`inspect`), so "stale" always means
 * "`init --agents <agent> --write` would change this file".
 */
import { homedir } from "node:os";
import {
	CODEX_HOOKS_FIX,
	CODEX_PROJECT_FIX,
	type CodexTrust,
	codexHome,
	codexTrust,
} from "./codex-trust.ts";
import type { Environment } from "./detect.ts";
import { type AgentsOptions, contextFor, type Entry, inspect, planFor } from "./index.ts";
import { AGENT_IDS, type AgentId } from "./plan.ts";

export interface AgentReport {
	agent: AgentId;
	/** Something of this agent's own (hooks, MCP, a config file) is on disk. */
	installed: boolean;
	/** The version that wrote it, from a skill stamp or a pinned command; null when none says. */
	version: string | null;
	/** The files `init --agents` would create or change. */
	stale: Entry[];
	/** Files of the plan that are in order. */
	ok: Entry[];
	/** Files left alone because they are the user's, or that a person has to edit. */
	notes: Entry[];
	/** Codex only: whether Codex trusts the project and the hooks `init` wrote (`codex-trust.ts`). */
	trust?: CodexTrust;
}

/** Files every agent shares: they do not show that one agent in particular is installed. */
const shared = (e: Entry) =>
	e.op.path === "AGENTS.md" ||
	e.op.path === ".gitignore" ||
	e.op.kind === "skill" ||
	e.op.path === ".mcp.json";

export function agentReports(
	root: string,
	o: Pick<AgentsOptions, "version" | "skillsDir"> & { codexHome?: string } = {}
): AgentReport[] {
	const ctx = contextFor(root, o);
	return AGENT_IDS.map((agent) => {
		const entries = inspect(root, planFor(root, [agent], ctx));
		const own = entries.filter((e) => !shared(e));
		const sharedInstalled = entries.filter(
			(e) => shared(e) && e.op.kind === "skill" && e.status !== "missing" && e.status !== "foreign"
		);
		// `.mcp.json` and the skills are read by several agents: they count only together with a file of the agent's own,
		// except Claude Code, whose skills live in a directory nobody else reads.
		const installed =
			own.some((e) => e.status !== "missing") ||
			(agent === "claude" && sharedInstalled.some((e) => e.op.path.startsWith(".claude/")));
		const version =
			entries.find((e) => e.op.kind === "skill" && e.version)?.version ??
			entries.find((e) => e.version && e.version !== "ok" && e.version !== "local")?.version ??
			null;
		return {
			agent,
			installed,
			version,
			stale: entries.filter((e) => e.status === "stale" || e.status === "missing"),
			ok: entries.filter((e) => e.status === "ok"),
			notes: entries.filter((e) => e.status === "foreign" || e.status === "manual"),
			...(agent === "codex" && installed
				? { trust: codexTrust(root, o.codexHome ?? codexHome(process.env.CODEX_HOME, homedir())) }
				: {}),
		};
	});
}

export interface AgentsDoctorOptions extends Pick<AgentsOptions, "version" | "skillsDir"> {
	log?: (line: string) => void;
	env?: Environment;
	/** Where Codex keeps its user config; `$CODEX_HOME`, else `~/.codex`. */
	codexHome?: string;
}

/** The lines about Codex's trust: the project, then each hook of ours. Nothing of a stored hash is printed. */
function trustLines(t: CodexTrust): string[] {
	const out: string[] = [];
	if (t.unreadable) {
		out.push(`  unknown ${t.configFile}: not TOML (${t.unreadable}), so trust could not be read`);
		return out;
	}
	out.push(
		t.projectTrusted
			? "  trust   project: trusted"
			: t.projectUntrusted
				? `  warn    project: marked untrusted in ${t.configFile}, so .codex/config.toml and .codex/hooks.json do not load\n      fix: set trust_level = "trusted" in that [projects."..."] table, or ${CODEX_PROJECT_FIX}`
				: `  warn    project: not trusted, so .codex/config.toml and .codex/hooks.json do not load\n      fix: ${CODEX_PROJECT_FIX}`
	);
	for (const h of t.hooks)
		out.push(
			h.trusted
				? `  trust   hook ${h.event}: trusted (the stored hash is not checked: re-trust after init --agents rewrites the hooks)`
				: `  warn    hook ${h.event}: not trusted, codex skips it (silently in codex exec)\n      fix: ${CODEX_HOOKS_FIX}`
		);
	return out;
}

/** Prints the report; the exit code is 0 (a stale file is a warning, `init --agents --write` fixes it). */
export function runAgentsDoctor(
	root: string,
	o: AgentsDoctorOptions = {}
): { reports: AgentReport[]; code: number } {
	const log = o.log ?? console.log;
	const reports = agentReports(root, o);
	const version = contextFor(root, o).version;
	const installed = reports.filter((r) => r.installed);
	if (!installed.length) {
		log(
			`doctor --agents: no agent integration installed in this project (package ${version}).\n      fix: codeatlas-ui init --agents auto --write`
		);
		return { reports, code: 0 };
	}
	let stale = 0;
	for (const r of installed) {
		const label = r.version
			? r.version === version
				? `${r.version}`
				: `${r.version}, package is ${version}`
			: `version unknown, package is ${version}`;
		log(`${r.agent.padEnd(9)} ${r.stale.length ? "stale" : "ok   "} ${label}`);
		for (const e of r.stale) {
			stale++;
			log(`  ${e.status.padEnd(7)} ${e.op.path} (${e.op.what})`);
		}
		for (const e of r.notes) log(`  ${e.status.padEnd(7)} ${e.op.path}: ${e.reason}`);
		if (r.trust) for (const line of trustLines(r.trust)) log(line);
	}
	log(
		stale
			? `\n${stale} file${stale === 1 ? "" : "s"} out of date.\n      fix: codeatlas-ui init --agents ${installed
					.filter((r) => r.stale.length)
					.map((r) => r.agent)
					.join(",")} --write`
			: "\ndoctor --agents: everything installed is up to date."
	);
	const trust = reports.find((r) => r.agent === "codex")?.trust;
	const untrusted = trust
		? trust.hooks.filter((h) => !h.trusted).length + Number(!trust.projectTrusted)
		: 0;
	if (trust && !trust.unreadable && untrusted)
		log(
			`Codex still skips ${untrusted === 1 ? "one thing" : `${untrusted} things`} until you trust ${untrusted === 1 ? "it" : "them"} (warnings above); the files are fine.`
		);
	return { reports, code: 0 };
}
