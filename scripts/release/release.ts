// `bun run release`: cut a release from main, like codeatlasdev/atlas. Applies the pending
// changesets (version + CHANGELOG), commits, tags @codeatlasdev/ui@X.Y.Z, pushes both atomically
// and watches the Release workflow the tag starts (npm publish, GitHub Release, docs deploy).
//
// Next: `bun run release --next` publishes main as it is, X.Y.Z-next.<time> on dist-tag next: no commit, no tag, no
// GitHub Release, no docs (#2193).
//
// Prerelease: `bunx changeset pre enter beta` (commit .changeset/pre.json), then `bun run release`
// → X.Y.Z-beta.N on dist-tag beta. `bunx changeset pre exit` before the next stable.
import { readdirSync, readFileSync } from "node:fs";
import { cli } from "../lib/cli.ts";
import { PREFIX, versionSteps } from "./release-meta.ts";
import { fail, NEXT, REPO, sh, watchRun } from "./watch-run.ts";

const { flags } = cli({
	usage: `usage: bun run release                  cut and publish the pending changesets (npm, GitHub, docs)
       bun run release --dry-run        show what would be released, change nothing
       bun run release --next           publish main as X.Y.Z-next.<time> on the dist-tag next (npm only)
       bun run release --publish <tag>  run the Release workflow again for a tag already on origin`,
	options: {
		"dry-run": { type: "boolean" },
		publish: { type: "string" },
		next: { type: "boolean" },
	},
});
const dry = flags["dry-run"] ?? false;

function act(cmd: string[]) {
	console.log(`+ ${cmd.join(" ")}`);
	if (!dry && Bun.spawnSync(cmd, { stdio: ["inherit", "inherit", "inherit"] }).exitCode !== 0) {
		fail(`${cmd.join(" ")} failed`);
	}
}
const version = () =>
	JSON.parse(readFileSync("packages/ui/package.json", "utf8")).version as string;
const onOrigin = (tag: string) =>
	sh(["git", "ls-remote", "--tags", "origin", `refs/tags/${tag}`]) !== "";

const watch = async (tag: string, since: string) =>
	dry ? console.log(`+ watch the Release run for ${tag}`) : watchRun(tag, since);
const now = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");

if (flags.next) {
	const since = now();
	act(["gh", "workflow", "run", "release.yml", "-R", REPO, "--ref", "main", "-f", "next=true"]);
	await watch(NEXT, since);
	process.exit(0);
}

if (flags.publish !== undefined) {
	const tag = flags.publish;
	if (!onOrigin(tag)) fail(`tag ${tag} is not on origin`);
	const since = now();
	act(["gh", "workflow", "run", "release.yml", "-R", REPO, "--ref", "main", "-f", `tag=${tag}`]);
	await watch(tag, since);
	process.exit(0);
}

for (const t of ["git", "gh", "bun"]) if (!Bun.which(t)) fail(`${t} not found`);
if (sh(["git", "rev-parse", "--abbrev-ref", "HEAD"]) !== "main") fail("must be on main");
if (sh(["git", "status", "--porcelain"]) !== "") fail("working tree is not clean");
sh(["git", "fetch", "-q", "--tags", "origin", "main"]);
if (sh(["git", "rev-parse", "HEAD"]) !== sh(["git", "rev-parse", "origin/main"])) {
	fail("HEAD differs from origin/main: pull first");
}

// `test:full` (cold package build, site build, unit, DOM, SSR and fixture tests; no browser, #1769) runs before anything
// is versioned or tagged. A red run stops here with the tree untouched. `--dry-run` only reports.
if (!dry) {
	// Pulling main leaves the old node_modules: the gate would test the dependencies of an earlier commit (#1914).
	act(["bun", "install", "--frozen-lockfile"]);
	console.log("▶ bun run test:full");
	if (
		Bun.spawnSync(["bun", "run", "test:full"], { stdio: ["inherit", "inherit", "inherit"] })
			.exitCode !== 0
	)
		fail("bun run test:full failed: nothing was versioned or tagged");
}

const pending = readdirSync(".changeset").filter((f) => f.endsWith(".md") && f !== "README.md");
const current = `${PREFIX}${version()}`;
if (pending.length === 0) {
	// Resume: the version commit landed but its tag never reached origin.
	if (onOrigin(current)) fail(`nothing to release: no pending changesets and ${current} is out`);
	console.log(`▶ no pending changesets; tagging the current version ${current}`);
} else {
	console.log(`▶ ${pending.length} pending changeset(s): ${pending.join(", ")}`);
	if (dry) {
		Bun.spawnSync(["bunx", "changeset", "status", "--verbose"], {
			stdio: ["inherit", "inherit", "inherit"],
		});
		process.exit(0);
	}
	for (const step of versionSteps()) act(step);
}
// The "Not provided yet" list of llms.txt reflects the issues open at this release (#941).
act(["bun", "scripts/release/not-provided.ts", "--write"]);
const tag = `${PREFIX}${version()}`;
if (onOrigin(tag)) fail(`tag ${tag} already exists on origin`);
if (sh(["git", "status", "--porcelain"]) !== "") {
	act(["git", "add", "-A"]);
	act(["git", "commit", "-m", `chore(release): ${tag}`]);
}
act(["git", "tag", "-a", tag, "-m", tag]);
const since = now();
// Atomic: main and the tag land together or not at all (admins bypass the main ruleset).
act(["git", "push", "--atomic", "origin", "main", `refs/tags/${tag}`]);
await watch(tag, since);
