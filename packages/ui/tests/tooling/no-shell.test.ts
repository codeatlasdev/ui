import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// #2855: the repository runs on Bun and TypeScript alone, the same on Windows, macOS and Linux.
const ROOT = join(import.meta.dir, "../../../..");
const git = (...args: string[]) =>
	Bun.spawnSync(["git", ...args], { cwd: ROOT })
		.stdout.toString()
		.split("\n")
		.filter(Boolean);
const tracked = git("ls-files").filter((f) => Bun.file(join(ROOT, f)).size > 0);
const read = (file: string) => readFileSync(join(ROOT, file), "utf8");
const yaml = (file: string) => Bun.YAML.parse(read(file));

/** `file: command` lines that may use another runtime or a shell, each with the reason. */
const ALLOWED: Record<string, string> = {
	"package.json: node scripts/release/smoke.js":
		"the release smoke test installs the tarball with npm and builds it under Node, as a consumer does",
	".github/workflows/release.yml: node scripts/release/smoke.js --smoke": "the same smoke test",
	".github/workflows/release.yml: npm i -g npm@11.21.3":
		"npm Trusted Publishing (provenance) is npm's own; bun publish has no OIDC",
	'.github/workflows/release.yml: if npm view "@codeatlasdev/ui@$V" version >/dev/null 2>&1; then':
		"the publish job has no checkout, only npm and the tarball",
	'.github/workflows/release.yml: npm publish ./*.tgz --provenance --access public --tag "$CHANNEL"':
		"Trusted Publishing",
	"plugins/codeatlas-ui/.mcp.json: npx":
		"the MCP server is a CLI bin that consumers run under Node",
};
const RUNNER = /(^|[\s;&|(])(npx|npm|node|sh|bash)($|\s)/;

/** Every command line the repository runs, as `file: line`. */
function commands(): string[] {
	const out: string[] = [];
	const add = (file: string, text: unknown) => {
		if (typeof text !== "string") return;
		for (const line of text.split("\n"))
			if (line.trim() && !line.trim().startsWith("#")) out.push(`${file}: ${line.trim()}`);
	};
	const walk = (file: string, node: unknown) => {
		if (!node || typeof node !== "object") return;
		for (const [key, value] of Object.entries(node)) {
			if (["run", "command", "setup", "archive", "pre_command"].includes(key)) add(file, value);
			walk(file, value);
		}
	};
	for (const file of ["package.json", "packages/ui/package.json", "site/package.json"])
		for (const script of Object.values(JSON.parse(read(file)).scripts)) add(file, script);
	for (const file of tracked)
		if (file.startsWith(".github/") && /\.ya?ml$/.test(file) && !file.includes("ISSUE_TEMPLATE"))
			walk(file, yaml(file));
	for (const file of ["atlas.yaml", "lefthook.yml"]) walk(file, yaml(file));
	walk(
		"plugins/codeatlas-ui/hooks/hooks.json",
		JSON.parse(read("plugins/codeatlas-ui/hooks/hooks.json"))
	);
	walk("plugins/codeatlas-ui/.mcp.json", JSON.parse(read("plugins/codeatlas-ui/.mcp.json")));
	return out;
}

describe("no shell scripts (#2855)", () => {
	it("tracks no shell script file", () => {
		expect(tracked.filter((f) => /\.(sh|bash|zsh|fish|ps1|cmd|bat)$/.test(f))).toEqual([]);
	});

	it("tracks no file that starts with a shell shebang", () => {
		const shebang = git("grep", "-nIE", "^#!.*[/ ](ba|z|da|k|fi)?sh($| )").filter((l) =>
			/^[^:]+:1:/.test(l)
		);
		expect(shebang).toEqual([]);
	});

	it("runs no command through a shell, node or npm without a reason", () => {
		const found = commands().filter((c) => RUNNER.test(c.slice(c.indexOf(": ") + 2)));
		expect(found.filter((c) => !(c in ALLOWED))).toEqual([]);
		expect(Object.keys(ALLOWED).filter((c) => !found.includes(c))).toEqual([]);
	});

	it("spawns no shell, node or npm from the repo tooling", () => {
		const spawns = git(
			"grep",
			"-nE",
			String.raw`\[\s*"(sh|bash|node|npm|npx)",`,
			"--",
			"scripts",
			"tools",
			"packages/ui/scripts",
			"site/scripts",
			":!scripts/release/smoke.js"
		);
		expect(spawns).toEqual([]);
	});
});

describe("no test leftovers in the repository (#2855)", () => {
	it("tracks no temporary folder or scratch file", () => {
		expect(
			tracked.filter((f) =>
				/(^|\/)(\.[\w-]+-(?=[A-Za-z0-9]{0,5}[A-Z0-9])[A-Za-z0-9]{6}\/|zz-)/.test(f)
			)
		).toEqual([]);
	});

	it("git ignores every temporary folder a test makes inside the repository", () => {
		const made = tracked
			.filter((f) => /\.(ts|js)$/.test(f) && f.includes("tests/"))
			.flatMap((f) => [
				...read(f).matchAll(/mkdtemp(?:Sync)?\(\s*join\((?!tmpdir\(\))\w+,\s*"([^"]+)"/g),
			])
			.map((m) => `${m[1]}Ab12Cd/x`);
		expect(made.length).toBeGreaterThan(0);
		// The shapes a deleted test left behind, committed by a `git add -A`.
		const paths = [...made, "packages/ui/.kit-fixture-Ab12Cd/x", "packages/ui/zz-scratch.mjs"];
		const ignored = git("check-ignore", "--no-index", ...paths);
		expect(paths.filter((p) => !ignored.includes(p))).toEqual([]);
	});
});
