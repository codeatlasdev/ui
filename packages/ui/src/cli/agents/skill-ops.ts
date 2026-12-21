/**
 * The skill directories of the plan: every skill the package ships, in the directory each agent reads, as a link
 * into the installed package when `ctx.linkFrom` is set and as a stamped copy when not (`skills.ts`).
 */
import { join } from "node:path";
import { relPosix } from "../paths.ts";
import type { AgentId, FileOp, PlanContext, SkillOp } from "./plan.ts";
import { readSkill, skillNames } from "./skills.ts";
import { blockLines, blockStart, HASH_FENCE, upsertBlock } from "./text.ts";

/** Where each agent reads skills from: the shared directory, except Claude Code, which has its own. */
const SKILLS_AT: Record<AgentId, string> = {
	claude: ".claude/skills",
	codex: ".agents/skills",
	omp: ".agents/skills",
	cursor: ".agents/skills",
	gemini: ".agents/skills",
	copilot: ".agents/skills",
	opencode: ".agents/skills",
};

/** Reads a skill's files once, on the first call: a linked skill never needs them. */
const once = <T>(read: () => T): (() => T) => {
	let value: T | undefined;
	return () => {
		value ??= read();
		return value;
	};
};

/**
 * `.gitignore`: the session baseline (`baseline`, an agent with a hook) and the skills of the plan that are links. The
 * lines of the block another agent's plan wrote stay, so each agent's plan finds the file up to date; a line of a skill
 * of this plan that is now a copy or the user's own goes.
 */
export function gitignoreOp(
	agents: AgentId[],
	baseline: boolean,
	skills: SkillOp[],
	foreign: (path: string) => boolean
): FileOp | null {
	const linked = (s: SkillOp) => s.link !== null && !foreign(s.path);
	const want = [
		...(baseline ? [".codeatlas/"] : []),
		...skills.filter(linked).map((s) => `/${s.path}`),
	];
	if (!want.length) return null;
	const drop = new Set(skills.filter((s) => !linked(s)).map((s) => `/${s.path}`));
	return {
		kind: "file",
		path: ".gitignore",
		agents,
		what: "ignores the session baseline and the linked skills",
		edit: (current) => {
			const kept = blockLines(current, HASH_FENCE).filter((l) => !drop.has(l));
			const lines = [...new Set([...kept, ...want])];
			return { text: upsertBlock(current, HASH_FENCE, HASH_FENCE.open, lines.join("\n")) };
		},
		installed: (current) => (blockStart(current, HASH_FENCE) ? "ok" : null),
	};
}

export function skillOps(ctx: PlanContext, agents: readonly AgentId[]): SkillOp[] {
	const names = skillNames(ctx.skillsDir);
	return [...new Set(agents.map((a) => SKILLS_AT[a]))].flatMap((dir) =>
		names.map((name): SkillOp => ({
			kind: "skill",
			path: `${dir}/${name}`,
			agents: agents.filter((a) => SKILLS_AT[a] === dir),
			name,
			link: ctx.linkFrom && relPosix(join(ctx.linkFrom, dir), join(ctx.skillsDir, name)),
			files: once(() => readSkill(ctx.skillsDir, name, ctx.version)),
			what: name.startsWith("ca-") ? "command" : "skill",
		}))
	);
}
