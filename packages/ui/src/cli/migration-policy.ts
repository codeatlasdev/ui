// The release policy of the migration registry: what a changeset and the CHANGELOG must cite (#382).
import type { MigrationFile } from "./migrations.ts";

/** A whole line `Migration: v3-grid-columns[, v3-row-to-flex]`: prose that merely starts with "Migration:" is not a citation. */
const MARKER = /^\s*Migration:\s*(v\d+-[a-z0-9-]+(?:\s*,\s*v\d+-[a-z0-9-]+)*)\s*$/gm;

/** Migration ids a text cites with `Migration: id[, id]` lines. */
function cited(text: string): string[] {
	return [...text.matchAll(MARKER)].flatMap((m) => m[1].split(/\s*,\s*/));
}

/** A changeset that announces a behaviour change, in any minor. */
const ANNOUNCES = /\bbehaviou?r(?:\s+changes?\b|\**:)/i;

/** A `major` changeset, or one announcing a behaviour change, must cite existing migration ids; returns the problem, or undefined. */
export function checkChangeset(source: string, ids: Set<string>): string | undefined {
	const front = source.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
	const major = /@codeatlasdev\/ui"?:\s*major/.test(front);
	if (!major && !ANNOUNCES.test(source)) return undefined;
	const used = cited(source);
	if (!used.length)
		return "a major or behaviour-change changeset needs a `Migration: <id>` line naming an entry of migrations/<major>.json";
	const unknown = used.filter((id) => !ids.has(id));
	return unknown.length ? `unknown migration id: ${unknown.join(", ")}` : undefined;
}

/**
 * Every bullet under a `### Major Changes` heading of CHANGELOG.md is covered, either by a registry
 * entry listing its changeset hash or by a `Migration: id` line. Returns one message per gap.
 */
export function checkChangelog(changelog: string, files: MigrationFile[]): string[] {
	const ids = new Set(files.flatMap((m) => m.entries.map((e) => e.id)));
	const known = new Set(files.flatMap((m) => m.entries.flatMap((e) => e.changesets)));
	const problems: string[] = [];
	let version = "";
	let major = false;
	let bullet: { hash: string; text: string } | undefined;
	const flush = () => {
		if (!bullet) return;
		const used = cited(bullet.text);
		const unknown = used.filter((id) => !ids.has(id));
		if (unknown.length) problems.push(`${version}: unknown migration id ${unknown.join(", ")}`);
		else if (!used.length && !known.has(bullet.hash))
			problems.push(`${version}: major change without a Migration id (${bullet.hash})`);
		bullet = undefined;
	};
	for (const line of changelog.split("\n")) {
		const v = line.match(/^## (\S+)/);
		if (v) {
			flush();
			version = v[1];
			major = false;
			continue;
		}
		const h = line.match(/^### (.+)/);
		if (h) {
			flush();
			major = h[1] === "Major Changes";
			continue;
		}
		if (!major) continue;
		const b = line.match(/^- ([0-9a-f]{7}): /);
		if (b) {
			flush();
			bullet = { hash: b[1], text: line };
		} else if (bullet) bullet.text += `\n${line}`;
	}
	flush();
	return problems;
}
