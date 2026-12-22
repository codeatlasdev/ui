import { existsSync } from "node:fs";
import type { Argv } from "./argv.ts";

/** The paths to read, `src` by default; undefined, with the reason printed, when one does not exist: no files is not a pass. */
export function pathsOf(a: Argv): string[] | undefined {
	const paths = a.args.length ? a.args : ["src"];
	const gone = paths.filter((p) => !existsSync(p));
	if (!gone.length) return paths;
	process.stderr.write(
		`${a.cmd}: ${gone.join(", ")} does not exist in ${process.cwd()}${a.args.length ? "" : `: pass the paths (codeatlas-ui ${a.cmd} app)`}\n`
	);
}
