/**
 * Pins the Claude Code plugin (`plugins/codeatlas-ui/`) to the package version: `plugin.json` `version`, the package
 * its `.mcp.json` starts, the one `hooks/check.sh` falls back to, and the release tag the marketplace installs it from
 * (`.claude-plugin/marketplace.json`, #1615: a relative source would install main, ahead of the published package).
 * Claude Code keeps a plugin on the version string in its manifest until it changes, and a source of `npm` derives
 * none, so the number has to be written down. Run by `bun run release` right after the version bump
 * (`scripts/release/release-meta.ts`); `tests/agent-plugin.test.ts` fails when it is stale.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "../../..");
const PLUGIN = "plugins/codeatlas-ui";
const PINNED = /(@codeatlasdev\/ui@)[0-9][^\s"']*/g;

/** The four files under the repository `root` rewritten for `version`; the paths of the ones that changed. */
export function syncPlugin(version: string, root = ROOT): string[] {
	const changed: string[] = [];
	const edit = (file: string, next: (src: string) => string) => {
		const path = join(root, file);
		const before = readFileSync(path, "utf8");
		const after = next(before);
		if (after === before) return;
		writeFileSync(path, after);
		changed.push(file);
	};
	const pin = (src: string) => src.replace(PINNED, `$1${version}`);
	edit(`${PLUGIN}/.claude-plugin/plugin.json`, (src) =>
		src.replace(/("version":\s*")[^"]*(")/, `$1${version}$2`)
	);
	edit(`${PLUGIN}/.mcp.json`, pin);
	edit(`${PLUGIN}/hooks/check.sh`, pin);
	edit(".claude-plugin/marketplace.json", pin);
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
