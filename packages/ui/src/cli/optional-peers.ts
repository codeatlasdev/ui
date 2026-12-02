import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/**
 * Whether an optional peer is installed for the project at `root`: listed in its `package.json`, or found in
 * a `node_modules` of `root` or of a directory above it (a hoisted workspace). A directory with no
 * `package.json` is not a project this can judge, so every peer counts as installed there.
 */
export function peerChecker(root: string): (peer: string) => boolean {
	const file = join(root, "package.json");
	if (!existsSync(file)) return () => true;
	let listed: Record<string, unknown> = {};
	try {
		const pkg = JSON.parse(readFileSync(file, "utf8")) as Record<string, Record<string, unknown>>;
		listed = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies };
	} catch {
		return () => true; // a package.json that does not parse is reported by its own tool
	}
	return (peer) => {
		if (peer in listed) return true;
		for (let dir = resolve(root); ; dir = dirname(dir)) {
			if (existsSync(join(dir, "node_modules", peer, "package.json"))) return true;
			if (dirname(dir) === dir) return false;
		}
	};
}
