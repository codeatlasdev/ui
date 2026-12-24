/** git and gh calls of a land: a failure throws (the queue reports it), a network fault is tried again. */
import { run } from "../lib/proc.ts";
import { isNetworkFault } from "./land-flow.ts";

/** The result of a command; `gh` and `git` calls that reach GitHub wait out a network fault. */
export function net(cmd: string, args: string[], cwd: string) {
	for (let attempt = 1; ; attempt++) {
		const r = run(cmd, args, { cwd, check: false });
		if (r.ok || attempt === 5 || !isNetworkFault(r.err)) return r;
		console.error(`network fault (try ${attempt}): ${r.err.trim().split("\n")[0]}`);
		Bun.sleepSync(attempt * 5000);
	}
}

/** stdout of a command that must pass. */
export function must(cmd: string, args: string[], cwd: string): string {
	const r = net(cmd, args, cwd);
	if (!r.ok)
		throw new Error(`${cmd} ${args.join(" ")} failed (${r.code})\n${r.out}${r.err}`.trim());
	return r.out;
}

/** Waits for the CI run of `sha` on main; the URL when it is red or never started. */
export async function mainCi(root: string, sha: string): Promise<string | undefined> {
	const query = [
		"run",
		"list",
		"--workflow",
		"ci.yml",
		"--commit",
		sha,
		"--json",
		"databaseId,url",
	];
	for (let attempt = 0; attempt < 30; attempt++) {
		const [newest] = JSON.parse(must("gh", query, root)) as { databaseId: number; url: string }[];
		if (newest) {
			const watch = Bun.spawn(["gh", "run", "watch", String(newest.databaseId), "--exit-status"], {
				cwd: root,
				stdout: "ignore",
				stderr: "pipe",
			});
			const err = await new Response(watch.stderr).text();
			if ((await watch.exited) === 0) return;
			return isNetworkFault(err) ? `${newest.url} (could not watch it: ${err.trim()})` : newest.url;
		}
		await Bun.sleep(3000);
	}
	return `no CI run for ${sha} after 90 s`;
}
