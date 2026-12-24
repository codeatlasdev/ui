// Run by the Release workflow (.github/workflows/release.yml) on the pushed tag:
//   bun scripts/release/release-meta.ts check <tag>    validates the tag, prints version=/channel= for $GITHUB_OUTPUT
//   bun scripts/release/release-meta.ts next       stamps the pending changesets as X.Y.Z-next.<time>, prints the same two
//   bun scripts/release/release-meta.ts notes <version> prints the GitHub Release body (CHANGELOG section + install)
import { readFileSync } from "node:fs";
import { loadMigrations } from "../../packages/ui/src/cli/migrations.ts";

export const PREFIX = "@codeatlasdev/ui@";

/**
 * Commands `bun run release` runs to turn pending changesets into the release commit. The bump
 * stamps the new version into the generated catalog ("Needs: @codeatlasdev/ui@<version>"), so the
 * manifest is rebuilt before `git add -A`; otherwise main keeps the previous stamp until an unrelated PR
 * rebuilds it. Which files that covers is `TREE_OUTPUTS` (packages/ui/scripts/build-manifest.ts), checked
 * against `scripts/lib/generated-paths.ts`, the one list of generated files.
 */
export function versionSteps(next = false): string[][] {
	return [
		// `next` (#2193): a snapshot of main (`.changeset/config.json`), stamped in the runner and never committed.
		...(next
			? [
					["bunx", "changeset", "version", "--snapshot", "next"],
					["bun", "install", "--lockfile-only"],
				]
			: [["bun", "run", "version"]]),
		// The Claude Code plugin names the package version in four places (packages/ui/scripts/sync-plugin.ts).
		["bun", "packages/ui/scripts/sync-plugin.ts"],
		["bun", "run", "--cwd", "packages/ui", "manifest", "--", "--skill"],
	];
}

/** Validates a release tag against the package version; channel = npm dist-tag. */
export function checkTag(tag: string, pkgVersion: string): { version: string; channel: string } {
	const m = /^(\d+\.\d+\.\d+)(?:-([a-z]+)\.\d+)?$/.exec(tag.slice(PREFIX.length));
	if (!tag.startsWith(PREFIX) || !m) {
		throw new Error(`tag ${tag} is not ${PREFIX}X.Y.Z or ${PREFIX}X.Y.Z-<pre>.N`);
	}
	const version = tag.slice(PREFIX.length);
	if (version !== pkgVersion) throw new Error(`tag ${tag} != packages/ui version ${pkgVersion}`);
	return { version, channel: m[2] ?? "latest" };
}

/** The version `next` stamped, and its channel. Without pending changesets nothing is stamped: main is the last release. */
export function nextVersion(version: string): { version: string; channel: string } {
	if (!/^\d+\.\d+\.\d+-next\.\d+$/.test(version))
		throw new Error(`no pending changesets: main is ${version}, already released`);
	return { version, channel: "next" };
}

/** The `## <version>` section of the CHANGELOG, or a pointer to the file. */
export function changelogSection(changelog: string, version: string): string {
	const lines = changelog.split("\n");
	const start = lines.indexOf(`## ${version}`);
	if (start === -1) return "See packages/ui/CHANGELOG.md.";
	const rest = lines.slice(start + 1);
	const end = rest.findIndex((l) => l.startsWith("## "));
	return (end === -1 ? rest : rest.slice(0, end)).join("\n").trim();
}

/** What a minor changes for an app that did nothing (the registry entries with `since`), in the registry's order. */
export function behaviourSection(version: string): string {
	const lines = loadMigrations()
		.flatMap((m) => m.entries)
		.filter((e) => e.since === version)
		.map((e) => `- \`${e.id}\` ${e.note} What to do: ${e.replacement}`);
	return lines.length ? `## Behaviour changes\n\n${lines.join("\n")}` : "";
}

/** Closes every GitHub Release body. */
export const THANKS =
	"## Special thanks\n\nTo our main supporters and special contributors, Fábio Henrique Araújo (@FabioHAraujo) and Richardson Douglas (@Richards0nd). 💛";

/** GitHub rejects a Release body over this many characters with HTTP 422 (#1773). */
export const GITHUB_BODY_MAX = 125_000;

/**
 * The GitHub Release body: the CHANGELOG section, the install line and the thanks. A section too long for GitHub is
 * cut at a whole line and says where the full list is (the 5.0.0 section was 190,094 characters).
 */
export function releaseNotes(section: string, version: string): string {
	const tail = `\n\n## Install\n\n\`\`\`bash\nbun add @codeatlasdev/ui@${version}\n\`\`\`\n\n${THANKS}`;
	if (section.length + tail.length <= GITHUB_BODY_MAX) return `${section}${tail}`;
	const lines = section.split("\n");
	const notice = (left: number) =>
		`\n\n… ${left} more lines. The full list: https://ui.codeatlas.com.br/changelog/${version}/ and https://github.com/codeatlasdev/ui/blob/main/packages/ui/CHANGELOG.md`;
	let kept = 0;
	let size = 0;
	// the notice's number only shrinks as more lines are kept, so its length at `lines.length` bounds it
	const budget = GITHUB_BODY_MAX - tail.length - notice(lines.length).length;
	while (kept < lines.length && size + lines[kept].length + 1 <= budget)
		size += lines[kept++].length + 1;
	return `${lines.slice(0, kept).join("\n")}${notice(lines.length - kept)}${tail}`;
}

if (import.meta.main) {
	const [cmd, arg = ""] = process.argv.slice(2);
	try {
		if (cmd === "check" || cmd === "next") {
			// Stdout is the step's output file: the steps print to stderr.
			for (const step of cmd === "next" ? versionSteps(true) : [])
				if (Bun.spawnSync(step, { stdout: Bun.stderr, stderr: "inherit" }).exitCode !== 0)
					throw new Error(`${step.join(" ")} failed`);
			const pkg = JSON.parse(readFileSync("packages/ui/package.json", "utf8"));
			const { version, channel } =
				cmd === "next" ? nextVersion(pkg.version) : checkTag(arg, pkg.version);
			console.log(`version=${version}\nchannel=${channel}`);
		} else if (cmd === "notes") {
			const section = changelogSection(readFileSync("packages/ui/CHANGELOG.md", "utf8"), arg);
			console.log(releaseNotes([behaviourSection(arg), section].filter(Boolean).join("\n\n"), arg));
		} else {
			throw new Error("usage: release-meta.ts check <tag> | next | notes <version>");
		}
	} catch (e) {
		console.error(`::error::${(e as Error).message}`);
		process.exit(1);
	}
}
