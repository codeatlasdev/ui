// A path of the catalogue is written only when it stays inside the project, through links too.
import { existsSync, lstatSync, realpathSync } from "node:fs";
import { join, sep } from "node:path";

/** Where `path` lands in the app at `root`; throws when that is not inside it. */
export function inside(root: string, path: string): string {
	const parts = path.split("/");
	// `\` and `:` cover Windows paths and drives; an empty first part is an absolute path.
	if (/[\\:]/.test(path) || parts.some((p) => p === "" || p === "." || p === ".."))
		throw new Error(`"${path}" is not a path inside the project; nothing was written`);
	const real = realpathSync(root) + sep;
	let at = root;
	for (const part of parts) {
		at = join(at, part);
		const stat = lstatSync(at, { throwIfNoEntry: false });
		if (!stat) break;
		if (stat.isSymbolicLink() && !(existsSync(at) && realpathSync(at).startsWith(real)))
			throw new Error(`${at} is a link that leaves the project; nothing was written`);
	}
	return join(root, path);
}
