// Which visits a run makes: the matrix narrowed by `AUDIT_ONLY`, `AUDIT_PROJECTS` and `AUDIT_SHARD` (`defineAudit`).
import { expectedVisits, hash, type VisitKey } from "./release-audit.js";

/** `i/n`: the i-th of n parts (1-based). */
export interface Shard {
	index: number;
	total: number;
}

/** Reads `AUDIT_SHARD`. Throws on anything but `i/n` with 1 <= i <= n. */
export function parseShard(raw: string | undefined): Shard | undefined {
	if (raw === undefined || raw === "") return undefined;
	const m = /^(\d+)\/(\d+)$/.exec(raw.trim());
	const index = Number(m?.[1]);
	const total = Number(m?.[2]);
	if (!m || index < 1 || total < 1 || index > total)
		throw new Error(`AUDIT_SHARD must be i/n with 1 <= i <= n (got "${raw}")`);
	return { index, total };
}

/**
 * The visits of a run: scenes x projects, narrowed by `only`, `projectFilter` and `shard`. A filter that
 * names nothing known throws: auditing nothing must not look like a pass.
 */
export function selectVisits(input: {
	scenes: readonly string[];
	projects: readonly string[];
	only?: readonly string[];
	projectFilter?: readonly string[];
	shard?: Shard;
}): VisitKey[] {
	let projects = [...input.projects];
	if (input.projectFilter?.length) {
		for (const p of input.projectFilter)
			if (!projects.includes(p))
				throw new Error(
					`AUDIT_PROJECTS names ${p}, which is not a project (${projects.join(", ")})`
				);
		projects = projects.filter((p) => input.projectFilter?.includes(p));
	}
	let scenes = [...input.scenes];
	if (input.only?.length) {
		for (const o of input.only)
			if (!scenes.some((s) => s.includes(o))) throw new Error(`AUDIT_ONLY "${o}" matches no scene`);
		scenes = scenes.filter((s) => input.only?.some((o) => s.includes(o)));
	}
	const visits = expectedVisits(scenes, projects);
	const { shard } = input;
	// By hash of the visit, not by position: adding a scene does not move every other visit to another shard.
	return shard
		? visits.filter((v) => hash(`${v.project}\n${v.scene}`) % shard.total === shard.index - 1)
		: visits;
}
