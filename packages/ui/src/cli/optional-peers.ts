import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { PeerProblem } from "../lib/integrations/optional-peers.ts";

// The CLI's one module for optional peers: the table lives in the library (the Vite plugin reads it too).
export {
	missingPeerMessage,
	type PeerProblem,
	peerOf,
} from "../lib/integrations/optional-peers.ts";

/** The lockfiles and what each package manager runs to install everything and to add one package. */
const MANAGERS = [
	{ lock: ["bun.lock", "bun.lockb"], install: "bun install", add: "bun add" },
	{ lock: ["pnpm-lock.yaml"], install: "pnpm install", add: "pnpm add" },
	{ lock: ["yarn.lock"], install: "yarn", add: "yarn add" },
	{ lock: ["package-lock.json"], install: "npm install", add: "npm install" },
] as const;

/** The first directory from `root` upwards that holds one of `names`, or undefined; `last` ends the walk at the directory that holds it. */
function findUp(root: string, names: readonly string[], last?: string): string | undefined {
	for (let dir = resolve(root); ; dir = dirname(dir)) {
		if (names.some((n) => existsSync(join(dir, n)))) return dir;
		if (dirname(dir) === dir || (last && existsSync(join(dir, last)))) return undefined;
	}
}

/**
 * The package manager of the project: its nearest lockfile, up to the root of the repository (one left in a
 * parent folder by accident is not the project's). A project with none yet: the one that runs
 * this command (`npx`, `pnpm dlx` and `bunx` name themselves in `npm_config_user_agent`), else bun.
 */
function managerOf(root: string): (typeof MANAGERS)[number] {
	const dir = findUp(
		root,
		MANAGERS.flatMap((m) => m.lock),
		".git"
	);
	if (dir) return MANAGERS.find((m) => m.lock.some((l) => existsSync(join(dir, l)))) ?? MANAGERS[0];
	const agent = process.env.npm_config_user_agent?.split("/")[0] ?? "";
	return MANAGERS.find((m) => m.add.split(" ")[0] === agent) ?? MANAGERS[0];
}

/** The command that installs what `package.json` lists, by the project's lockfile. */
export const installCommand = (root: string): string => managerOf(root).install;

/** The command that adds a package, by the project's lockfile. */
export const addCommand = (root: string): string => managerOf(root).add;

/** The command that starts the app's dev server. */
export const devCommand = (root: string): string => `${managerOf(root).add.split(" ")[0]} run dev`;

/**
 * What is wrong with an optional peer for the project at `root`, or undefined when it is fine. Installed means
 * `<dir>/node_modules/<peer>/package.json` exists in `root` or a directory above it (a hoisted workspace): being
 * listed in `package.json` is not enough, because the build needs the files. A listed peer that is missing is
 * `listed` and the fix is the project's install command; one that is not listed is added (`bun add <peer>`, by the
 * lockfile's manager). Yarn Plug'n'Play (`.pnp.cjs` up the tree) has no `node_modules`, so the listing is trusted
 * there. A directory with no `package.json`, or one that does not parse, is not a project this can judge: nothing
 * is reported.
 */
export function peerChecker(root: string): (peer: string) => PeerProblem | undefined {
	const file = join(root, "package.json");
	if (!existsSync(file)) return () => undefined;
	let listed: Record<string, unknown> = {};
	try {
		const pkg = JSON.parse(readFileSync(file, "utf8")) as Record<string, Record<string, unknown>>;
		listed = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies };
	} catch {
		return () => undefined; // a package.json that does not parse is reported by its own tool
	}
	const pnp = findUp(root, [".pnp.cjs"]) !== undefined;
	const manager = managerOf(root);
	return (peer) => {
		const isListed = peer in listed;
		if (isListed && pnp) return undefined;
		for (let dir = resolve(root); ; dir = dirname(dir)) {
			if (existsSync(join(dir, "node_modules", peer, "package.json"))) return undefined;
			if (dirname(dir) === dir) break;
		}
		return { listed: isListed, fix: isListed ? manager.install : `${manager.add} ${peer}` };
	};
}
