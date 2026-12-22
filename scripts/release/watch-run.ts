// Finds the Release run a tag (or `--next`) started and waits for it: the last step of `bun run release`.
import { PREFIX } from "./release-meta.ts";

export const REPO = "codeatlasdev/ui";
/** What the run of `--next` is called (`run-name` in release.yml). */
export const NEXT = "next";

export function fail(msg: string): never {
	console.error(`✗ ${msg}`);
	process.exit(1);
}
export function sh(cmd: string[], opts: { quiet?: boolean } = {}): string {
	const p = Bun.spawnSync(cmd, { stdout: "pipe", stderr: opts.quiet ? "pipe" : "inherit" });
	if (p.exitCode !== 0) fail(`${cmd.join(" ")} failed`);
	return p.stdout.toString().trim();
}

/** Waits for the run of `tag` that started after `since`; exits 1 when there is none or it fails. */
export async function watchRun(tag: string, since: string) {
	let id = "";
	for (let i = 0; i < 24 && !id; i++) {
		await Bun.sleep(5000);
		id = sh([
			"gh",
			"run",
			"list",
			"-R",
			REPO,
			"--workflow",
			"release.yml",
			"--limit",
			"10",
			"--json",
			"databaseId,createdAt,displayTitle",
			"--jq",
			`[.[] | select(.createdAt >= "${since}" and (.displayTitle | contains("${tag}")))] | last | .databaseId // empty`,
		]);
	}
	if (!id) fail(`no Release run started for ${tag}`);
	console.log(`▶ ${sh(["gh", "run", "view", id, "-R", REPO, "--json", "url", "-q", ".url"])}`);
	Bun.spawnSync(["gh", "run", "watch", id, "-R", REPO, "--interval", "20"], { stdout: "ignore" });
	const conclusion = sh([
		"gh",
		"run",
		"view",
		id,
		"-R",
		REPO,
		"--json",
		"conclusion",
		"-q",
		".conclusion",
	]);
	if (conclusion !== "success")
		fail(`Release run ${id}: ${conclusion} (gh run view ${id} --log-failed)`);
	const at = tag === NEXT ? "?activeTab=versions" : `/v/${tag.slice(PREFIX.length)}`;
	console.log(`✔ ${tag} published: https://www.npmjs.com/package/@codeatlasdev/ui${at}`);
}
