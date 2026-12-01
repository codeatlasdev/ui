/**
 * Copies the agent skills (`.agents/skills/*`, the one source) into the package as `skills/<name>/`, so an installed
 * version carries the skills that match its code: `files` ships them, `codeatlas-ui init --agents` copies them into a
 * project, and a plugin or `npx skills` can read them from `node_modules/@codeatlasdev/ui/skills`. `skills/` is a
 * build output and is not committed; `tests/agent-skills-package.test.ts` fails when a built copy drifts from the source.
 *
 * The Claude Code plugin needs real files too: Claude Code rejects a symlink that leads outside the plugin
 * (`path escapes plugin directory`), so a plugin cloned from git would load with no skills. `plugins/codeatlas-ui/skills/`
 * is a committed copy, rewritten by `manifest -- --skill` (`PLUGIN_SKILLS_DEST`), and the same test covers it.
 */
import { cpSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

export const SKILLS_SOURCE = resolve(import.meta.dir, "../../../.agents/skills");
export const SKILLS_DEST = resolve(import.meta.dir, "../skills");
export const PLUGIN_SKILLS_DEST = resolve(import.meta.dir, "../../../plugins/codeatlas-ui/skills");

/** Replaces `dest` with a copy of `source`; returns how many skills it holds. */
export function syncSkills(source = SKILLS_SOURCE, dest = SKILLS_DEST): number {
	rmSync(dest, { recursive: true, force: true });
	cpSync(source, dest, { recursive: true });
	return readdirSync(dest, { withFileTypes: true }).filter((e) => e.isDirectory()).length;
}

if (import.meta.main)
	console.log(`skills: ${syncSkills()} copied to ${join("packages/ui", "skills")}`);
