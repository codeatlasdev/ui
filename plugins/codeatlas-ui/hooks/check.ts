// Runs `codeatlas-ui check` for the plugin's hooks, on Bun: the project's own install when the app depends on a
// version that has `check` (5.0 and later), else the package pinned to this plugin's version. An older install would
// print its help, and on SessionStart that output goes into the agent's context (#1615). The package is always named
// (-p): `bunx` on the bin name alone would download a different package. It runs on the user's machine: it imports
// nothing but Node's own modules. The CLI itself runs under Node when there is one, as its `#!` line asks.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PINNED = "@codeatlasdev/ui@5.2.1";

/** The command for the project in `dir`; `node` is the path of Node, or null to run the CLI on Bun. */
export function command(dir: string, args: string[], node: string | null, bun = process.execPath) {
	const check = ["check", "--dir", dir, ...args];
	const pkg = join(dir, "node_modules/@codeatlasdev/ui");
	try {
		const { version, bin } = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8"));
		const entry = join(pkg, bin["codeatlas-ui"]);
		if (Number.parseInt(version, 10) >= 5 && existsSync(entry))
			return [node ?? bun, entry, ...check];
	} catch {
		// Not installed, or not a package this can start: the pinned one.
	}
	return [bun, "x", "-p", PINNED, "codeatlas-ui", ...check];
}

if (import.meta.main) {
	const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
	const child = Bun.spawnSync(command(dir, process.argv.slice(2), Bun.which("node")), {
		stdio: ["inherit", "inherit", "inherit"],
	});
	process.exit(child.exitCode ?? 1);
}
