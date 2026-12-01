/**
 * Pins the Claude Code plugin (`plugins/codeatlas-ui/`) to the package version: `plugin.json` `version`, the package
 * its `.mcp.json` starts and the one `hooks/check.sh` falls back to. Claude Code keeps a plugin on the version string
 * in its manifest until it changes, and a source of `npm` derives none, so the number has to be written down. Run by
 * `bun run release` right after the version bump (`scripts/release-meta.ts`); `tests/agent-plugin.test.ts` fails when it
 * is stale.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const PLUGIN_DIR = resolve(import.meta.dir, "../../../plugins/codeatlas-ui");
const PINNED = /(@codeatlasdev\/ui@)[0-9][^\s"']*/g;

/** The three files of `dir` rewritten for `version`; the names of the ones that changed. */
export function syncPlugin(version: string, dir = PLUGIN_DIR): string[] {
	const changed: string[] = [];
	const edit = (file: string, next: (src: string) => string) => {
		const path = join(dir, file);
		const before = readFileSync(path, "utf8");
		const after = next(before);
		if (after === before) return;
		writeFileSync(path, after);
		changed.push(file);
	};
	edit(".claude-plugin/plugin.json", (src) =>
		src.replace(/("version":\s*")[^"]*(")/, `$1${version}$2`)
	);
	edit(".mcp.json", (src) => src.replace(PINNED, `$1${version}`));
	edit("hooks/check.sh", (src) => src.replace(PINNED, `$1${version}`));
	return changed;
}

if (import.meta.main) {
	const version = JSON.parse(readFileSync(resolve(import.meta.dir, "../package.json"), "utf8"))
		.version as string;
	const changed = syncPlugin(version);
	console.log(
		changed.length
			? `plugin: pinned to ${version} (${changed.join(", ")})`
			: `plugin: already ${version}`
	);
}
