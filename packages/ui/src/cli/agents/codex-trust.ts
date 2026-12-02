/**
 * Codex skips a project's `.codex/config.toml` and `.codex/hooks.json` until the project is trusted, and skips each
 * hook until it was reviewed in `/hooks`; in `codex exec` the skip is silent (#1626). Both facts live in the user's
 * `$CODEX_HOME/config.toml` (default `~/.codex`):
 *
 *   [projects."<absolute project path>"]
 *   trust_level = "trusted"
 *
 *   [hooks.state."<absolute path of hooks.json>:<event in snake_case>:<group index>:<handler index>"]
 *   trusted_hash = "..."
 *
 * The project entry was confirmed with `codex exec --trust` (codex-cli 0.172.0, temp `CODEX_HOME`): it writes exactly
 * that table, under the real path (`/private/tmp/...` on macOS). Codex writes the hook entries only from the
 * interactive `/hooks` screen, so the key format is taken from the docs and the binary's field names, not from a run.
 * The hash is not checked: it is a digest Codex computes from the hook, and a changed hook asks again.
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parse } from "smol-toml";
import { OUR_HOOK } from "./hooks.ts";

/** What to do about a hook Codex has not trusted. */
export const CODEX_HOOKS_FIX =
	"open codex in this project, run /hooks and trust the codeatlas-ui hooks";
/**
 * What to do about a project Codex has not trusted. `codex exec --trust` also lets the project's MCP commands run
 * outside the sandbox (`codex exec --help`, 0.172.0), so it is never suggested without that side effect (#1628).
 */
export const CODEX_PROJECT_FIX =
	"open codex in this project and trust it (`codex exec --trust` does the same and also lets this project's MCP commands run outside the sandbox)";

export interface CodexHookTrust {
	/** The event as `hooks.json` spells it: `PostToolUse`. */
	event: string;
	/** The key of its entry in `[hooks.state]`. */
	key: string;
	trusted: boolean;
}

export interface CodexTrust {
	/** `$CODEX_HOME/config.toml`. */
	configFile: string;
	/** Why the file could not be read (it is not TOML), when that is so; the trust is then unknown. */
	unreadable?: string;
	/** The project, or a repository above it, has `trust_level = "trusted"`. */
	projectTrusted: boolean;
	/** `trust_level = "untrusted"`: Codex will not ask again until the setting is changed. */
	projectUntrusted: boolean;
	/** One per hook of ours in `.codex/hooks.json`. */
	hooks: CodexHookTrust[];
}

type Table = Record<string, unknown>;
const table = (v: unknown): Table =>
	v && typeof v === "object" && !Array.isArray(v) ? (v as Table) : {};

const snake = (event: string) => event.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

const real = (path: string) => {
	try {
		return realpathSync(path);
	} catch {
		return path;
	}
};

/** The paths Codex may know the project by: as given, resolved, and the repository root above it (each both ways). */
function projectPaths(root: string): string[] {
	const paths = new Set<string>();
	for (let dir = resolve(root); ; dir = dirname(dir)) {
		paths.add(dir);
		paths.add(real(dir));
		if (existsSync(join(dir, ".git")) || dirname(dir) === dir) break;
	}
	return [...paths];
}

/** The hooks of ours in `.codex/hooks.json`, with the position Codex keys their trust by. */
function ourHooks(root: string): { event: string; group: number; handler: number }[] {
	const file = join(root, ".codex/hooks.json");
	if (!existsSync(file)) return [];
	let events: Table;
	try {
		events = table(table(JSON.parse(readFileSync(file, "utf8"))).hooks);
	} catch {
		return [];
	}
	const out: { event: string; group: number; handler: number }[] = [];
	for (const [event, groups] of Object.entries(events))
		(Array.isArray(groups) ? groups : []).forEach((group, g) => {
			const handlers = table(group).hooks;
			(Array.isArray(handlers) ? handlers : []).forEach((h, i) => {
				const command = table(h).command;
				if (typeof command === "string" && command.includes(OUR_HOOK))
					out.push({ event, group: g, handler: i });
			});
		});
	return out;
}

/** Where Codex keeps its user config: `$CODEX_HOME` (`fromEnv`), else `~/.codex`. */
export const codexHome = (fromEnv: string | undefined, home: string): string =>
	fromEnv || join(home, ".codex");

/** Reads the trust of the project at `root` and of the hooks `init --agents codex` wrote there. */
export function codexTrust(root: string, home: string): CodexTrust {
	const configFile = join(home, "config.toml");
	const hooks = ourHooks(root);
	const result: CodexTrust = {
		configFile,
		projectTrusted: false,
		projectUntrusted: false,
		hooks: [],
	};
	let config: Table = {};
	if (existsSync(configFile))
		try {
			config = parse(readFileSync(configFile, "utf8"));
		} catch (e) {
			result.unreadable = (e as Error).message.split("\n")[0];
		}
	const projects = table(config.projects);
	const levels = projectPaths(root).map((p) => table(projects[p]).trust_level);
	result.projectTrusted = levels.includes("trusted");
	result.projectUntrusted = !result.projectTrusted && levels.includes("untrusted");
	const state = table(table(config.hooks).state);
	const files = [
		...new Set([join(real(root), ".codex/hooks.json"), join(resolve(root), ".codex/hooks.json")]),
	];
	result.hooks = hooks.map(({ event, group, handler }) => {
		const keys = files.map((f) => `${f}:${snake(event)}:${group}:${handler}`);
		const hash = (key: string) => table(state[key]).trusted_hash;
		return {
			event,
			key: keys[0],
			trusted: keys.some((k) => typeof hash(k) === "string" && hash(k) !== ""),
		};
	});
	return result;
}
