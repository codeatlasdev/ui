/**
 * `codeatlas-ui init --agents [claude,codex,omp,cursor,gemini,copilot,opencode|auto]` and `doctor --agents`: the same
 * plan (`plan.ts`) run two ways. `init` writes it (or, without `--write`, reports the diff), `doctor` compares it with
 * the disk and says what is installed, at which version, and what is stale. Run twice, `init` changes nothing.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { unifiedDiff } from "../diff.ts";
import { CODEX_HOOKS_FIX, CODEX_PROJECT_FIX } from "./codex-trust.ts";
import { currentEnvironment, detectAgents, type Environment } from "./detect.ts";
import { PACKAGE } from "./hooks.ts";
import { AGENT_IDS, type AgentId, type FileOp, type Op, type PlanContext, plan } from "./plan.ts";
import { skillState, writeSkill } from "./skill-state.ts";
import { installedSkillsDir, packagedSkillsDir, packageVersion } from "./skills.ts";

export { AGENT_IDS, type AgentId } from "./plan.ts";

export interface AgentsOptions {
	/** Agent names, or `["auto"]`. */
	agents: string[];
	/** Apply the plan. Without it nothing touches the disk. */
	write?: boolean;
	log?: (line: string) => void;
	/** Where `auto` looks beside the project; the real home and PATH by default. */
	env?: Environment;
	/** Overrides for tests: the version to pin and the directory to copy skills from when none is installed. */
	version?: string;
	skillsDir?: string;
}

/** `agents` as ids, `auto` resolved against the project and the machine; an error message when a name is wrong. */
export function resolveAgents(
	root: string,
	names: readonly string[],
	env: Environment
): { agents: AgentId[]; why?: Map<AgentId, string> } | { error: string } {
	if (names.length === 1 && names[0] === "auto") {
		const found = detectAgents(root, env);
		if (!found.size)
			return {
				error: `no coding agent found in this project or on this machine. Name them: --agents ${AGENT_IDS.join(",")}`,
			};
		return { agents: AGENT_IDS.filter((a) => found.has(a)), why: found };
	}
	const unknown = names.filter((n) => !(AGENT_IDS as readonly string[]).includes(n));
	if (unknown.length || !names.length)
		return {
			error: `unknown agent "${unknown[0] ?? ""}" for --agents (${AGENT_IDS.join(", ")} or auto)`,
		};
	return { agents: AGENT_IDS.filter((a) => names.includes(a)) };
}

function dependsOnPackage(root: string): boolean {
	try {
		const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
		return Boolean({ ...pkg.dependencies, ...pkg.devDependencies }[PACKAGE]);
	} catch {
		return false;
	}
}

/** What `plan` needs from the project and from the running package. */
export function contextFor(
	root: string,
	o: Pick<AgentsOptions, "version" | "skillsDir"> = {}
): PlanContext {
	const installed = installedSkillsDir(root);
	return {
		version: o.version ?? packageVersion(),
		skillsDir: installed ?? o.skillsDir ?? packagedSkillsDir(),
		linkFrom: installed && root,
		local: dependsOnPackage(root),
	};
}

/** The plan for `agents` in `root`: OpenCode's JSONC file is the one edited when it exists. */
export function planFor(root: string, agents: readonly AgentId[], ctx: PlanContext): Op[] {
	return plan(ctx, {
		agents,
		opencodeFile:
			existsSync(join(root, "opencode.jsonc")) && !existsSync(join(root, "opencode.json"))
				? "opencode.jsonc"
				: "opencode.json",
		foreign: (path) => skillState(join(root, path), () => new Map()).state === "foreign",
	});
}

const read = (abs: string): string | null => (existsSync(abs) ? readFileSync(abs, "utf8") : null);

export type Status = "missing" | "ok" | "stale" | "foreign" | "manual";

export interface Entry {
	op: Op;
	status: Status;
	/** The version of ours found on disk, null when none. */
	version: string | null;
	/** Why the op is `foreign` or `manual`. */
	reason?: string;
}

/** Compares every operation with the disk. */
export function inspect(root: string, ops: readonly Op[]): Entry[] {
	return ops.map((op): Entry => {
		if (op.kind === "skill") {
			const s = skillState(join(root, op.path), op.files, op.link);
			if (s.state === "missing") return { op, status: "missing", version: null };
			if (s.state === "foreign")
				return { op, status: "foreign", version: null, reason: "a skill of yours with this name" };
			return { op, status: s.same ? "ok" : "stale", version: s.version };
		}
		const current = read(join(root, op.path));
		const edit = op.edit(current);
		const version = op.installed(current);
		if ("manual" in edit) return { op, status: "manual", version, reason: edit.manual };
		if ("skip" in edit) return { op, status: "foreign", version, reason: edit.skip };
		if (current === null || version === null) return { op, status: "missing", version };
		return { op, status: edit.text === current ? "ok" : "stale", version };
	});
}

function applyFile(root: string, op: FileOp, write: boolean, log: (l: string) => void) {
	const abs = join(root, op.path);
	const current = read(abs);
	const edit = op.edit(current);
	if ("manual" in edit) {
		log(`  manual  ${op.path}: not changed, ${edit.manual}. Add the ${op.what} by hand.`);
		return { ok: false, pending: 0 };
	}
	if ("skip" in edit) {
		log(`  skip    ${op.path}: ${edit.skip}`);
		return { ok: true, pending: 0 };
	}
	if (current !== null && edit.text === current) {
		log(`  ok      ${op.path} (already set up)`);
		return { ok: true, pending: 0 };
	}
	if (!write) {
		log(
			current === null
				? `  would create  ${op.path}`
				: `  diff    ${op.path} (exists, not modified)\n${unifiedDiff(op.path, current, edit.text)}\n`
		);
		return { ok: true, pending: 1 };
	}
	mkdirSync(dirname(abs), { recursive: true });
	writeFileSync(abs, edit.text);
	log(`  ${current === null ? "create" : "patch "}  ${op.path}`);
	return { ok: true, pending: 0 };
}

/** The lines after the files: what the person still has to do for an agent to use them. */
function notes(agents: readonly AgentId[], local: boolean, version: string): string[] {
	const out: string[] = [];
	if (!local)
		out.push(
			`@codeatlasdev/ui is not a dependency of this project: the hooks run it through npx (pinned to ${version}) on every edit. Add it as a dev dependency to run node_modules/.bin/codeatlas-ui instead.`
		);
	if (agents.includes("codex"))
		out.push(
			`Codex: it skips the hooks until you trust them (silently in codex exec): ${CODEX_HOOKS_FIX} (a changed hook asks again). The project must be trusted too, or .codex/config.toml and .codex/hooks.json do not load: ${CODEX_PROJECT_FIX}. \`codeatlas-ui doctor --agents\` reports both.`
		);
	if (agents.includes("claude"))
		out.push(
			"Claude Code: approve the codeatlas-ui MCP server from .mcp.json the first time it asks."
		);
	if (agents.includes("gemini"))
		out.push("Gemini CLI: confirm the project hooks when it asks (they are fingerprinted).");
	if (agents.includes("omp"))
		out.push(
			"omp: the before-it-stops check runs in the main session only; omp does not fire session_stop for subagents."
		);
	if (agents.includes("opencode"))
		out.push(
			"OpenCode: skills, MCP and the AGENTS.md block only; it has no verified hook to run the check."
		);
	return out;
}

/** True when every operation was applied or reported; false when a file needs a person (`manual`). */
export function initAgents(root: string, o: AgentsOptions): boolean {
	const log = o.log ?? console.log;
	const resolved = resolveAgents(
		root,
		o.agents,
		o.env ?? currentEnvironment(process.env.HOME ?? "")
	);
	if ("error" in resolved) {
		log(resolved.error);
		return false;
	}
	const { agents, why } = resolved;
	log(`Agents: ${agents.map((a) => (why ? `${a} (${why.get(a)})` : a)).join(", ")}.\n`);
	const ctx = contextFor(root, o);
	let ok = true;
	let pending = 0;
	for (const op of planFor(root, agents, ctx)) {
		if (op.kind === "file") {
			const r = applyFile(root, op, Boolean(o.write), log);
			ok &&= r.ok;
			pending += r.pending;
			continue;
		}
		const s = skillState(join(root, op.path), op.files, op.link);
		const verb = s.state === "missing" ? "create" : "update";
		const copy = () => `${op.path}/ (${op.files().size} files)`;
		if (s.state === "foreign") log(`  skip    ${op.path}: a ${op.what} of yours with this name`);
		else if (s.state === "managed" && s.same) log(`  ok      ${op.path} (already set up)`);
		else if (!o.write) {
			pending++;
			log(op.link ? `  would link  ${op.path} -> ${op.link}` : `  would ${verb}  ${copy()}`);
		} else if (writeSkill(join(root, op.path), op.files, op.link) === "link")
			log(`  link    ${op.path}`);
		else log(`  ${op.link ? "copy  " : verb}  ${copy()}`);
	}
	if (pending)
		log(
			`\n${pending} change(s) not applied. Re-run with --write to create the files and apply the diffs above.`
		);
	for (const n of notes(agents, ctx.local, ctx.version)) log(`\n  note    ${n}`);
	return ok;
}
