import {
	copyFileSync,
	cpSync,
	existsSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative } from "node:path";
import type { ModelSpec } from "./agents.ts";
import { cleanEnv, exec } from "./exec.ts";
import type { Arm } from "./types.ts";

// The temp project of one run: a fresh SvelteKit app from `codeatlas-ui init --write` with the library installed
// from the local build (a tarball of `packages/ui`). The `with` arm adds the skill and the MCP server on top.

export class HarnessError extends Error {}

const REPO = join(import.meta.dir, "../..");
export const PKG = join(REPO, "packages/ui");

const VERSIONS = (() => {
	const dev = JSON.parse(readFileSync(join(PKG, "package.json"), "utf8")).devDependencies as Record<
		string,
		string
	>;
	const pick = (...names: string[]) => Object.fromEntries(names.map((n) => [n, dev[n]]));
	return pick(
		"@sveltejs/kit",
		"@sveltejs/vite-plugin-svelte",
		"svelte",
		"svelte-check",
		"typescript",
		"vite",
		"playwright"
	);
})();

const APP_HTML = `<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />
		%sveltekit.head%
	</head>
	<body data-sveltekit-preload-data="hover">
		<div style="display: contents">%sveltekit.body%</div>
	</body>
</html>
`;

const VITE_CONFIG = `import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [sveltekit({ adapter: { name: "eval", adapt() {} } })],
});
`;

/** Pack the local build once per harness run: the same tarball every project installs. */
export async function packLibrary(dest: string): Promise<string> {
	if (!existsSync(join(PKG, "dist/bin/codeatlas-ui.js")))
		throw new HarnessError(
			"packages/ui/dist is not built: run `cd packages/ui && bun run build` first"
		);
	mkdirSync(dest, { recursive: true });
	const r = await exec(["npm", "pack", "--ignore-scripts", "--json", "--pack-destination", dest], {
		cwd: PKG,
		env: cleanEnv(),
		timeoutMs: 180_000,
	});
	if (r.code !== 0) throw new HarnessError(`npm pack failed: ${r.stderr.slice(-400)}`);
	const file = (JSON.parse(r.stdout) as { filename: string }[])[0].filename;
	return join(dest, file);
}

async function must(cmd: string[], cwd: string, what: string, timeoutMs = 240_000) {
	const r = await exec(cmd, { cwd, env: cleanEnv(), timeoutMs });
	if (r.code !== 0)
		throw new HarnessError(
			`${what} failed (exit ${r.code}): ${(r.stderr || r.stdout).slice(-500)}`
		);
	return r;
}

/** Every file under `dir`, relative, without `node_modules`. */
export function listFiles(dir: string): string[] {
	const out: string[] = [];
	const walk = (d: string) => {
		for (const e of readdirSync(d, { withFileTypes: true })) {
			if (e.name === "node_modules" || e.name === ".svelte-kit" || e.name === ".git") continue;
			const p = join(d, e.name);
			if (e.isDirectory()) walk(p);
			else out.push(relative(dir, p));
		}
	};
	if (existsSync(dir)) walk(dir);
	return out.sort();
}

export interface ProjectIn {
	root: string;
	tarball: string;
	arm: Arm;
	skillDir: string;
	/** Absolute path of `tasks/seeds/<seed>`; its tree is copied over `src/`. */
	seedDir?: string;
}

/**
 * The agent layer of the `with` arm: the skill where Claude Code and Codex look for it, and the MCP server.
 * One function on purpose: when `codeatlas-ui init --agents` (#1586) lands, this body becomes that command.
 */
export function installAgentLayer(root: string, skillDir: string) {
	for (const dir of [".claude/skills/codeatlas-ui", ".agents/skills/codeatlas-ui"])
		cpSync(skillDir, join(root, dir), { recursive: true });
	writeFileSync(
		join(root, ".mcp.json"),
		`${JSON.stringify({ mcpServers: { "codeatlas-ui": { command: join(root, "node_modules/.bin/ca-ui-mcp"), args: [] } } }, null, 2)}\n`
	);
}

export async function createProject(i: ProjectIn): Promise<void> {
	const { root } = i;
	mkdirSync(join(root, "src/routes"), { recursive: true });
	writeFileSync(
		join(root, "package.json"),
		`${JSON.stringify(
			{
				name: "eval-app",
				private: true,
				type: "module",
				scripts: {
					dev: "vite dev",
					build: "vite build",
					preview: "vite preview",
					check: "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json",
				},
				devDependencies: { ...VERSIONS, "@codeatlasdev/ui": `file:${i.tarball}` },
			},
			null,
			2
		)}\n`
	);
	writeFileSync(join(root, "vite.config.ts"), VITE_CONFIG);
	writeFileSync(
		join(root, "tsconfig.json"),
		`{\n\t"extends": "$app/tsconfig",\n\t"compilerOptions": { "strict": true }\n}\n`
	);
	writeFileSync(join(root, "src/app.html"), APP_HTML);
	writeFileSync(join(root, "src/routes/+page.svelte"), "<h1>Hello</h1>\n");
	writeFileSync(join(root, ".gitignore"), "node_modules\n.svelte-kit\n.audit\n");
	// Hoisted like npm and yarn: bun's default isolated layout hides the library's own dependencies (`@lucide/svelte`)
	// from the app, and a build that fails on an import the library ships would be the harness's fault, not the agent's.
	await must(["bun", "install", "--linker", "hoisted"], root, "bun install");
	await must(
		["node_modules/.bin/codeatlas-ui", "init", "--write"],
		root,
		"codeatlas-ui init --write"
	);
	if (i.seedDir) cpSync(i.seedDir, join(root, "src"), { recursive: true });
	if (i.arm === "with") installAgentLayer(root, i.skillDir);
	const git = (...a: string[]) =>
		must(
			[
				"git",
				"-c",
				"user.email=eval@local",
				"-c",
				"user.name=eval",
				"-c",
				"commit.gpgsign=false",
				"-c",
				"core.hooksPath=/dev/null",
				...a,
			],
			root,
			`git ${a[0]}`
		);
	await git("init", "-q");
	await git("add", "-A");
	await git("commit", "-q", "-m", "scaffold");
}

/** Files the run changed or added since the scaffold commit: `.svelte` sources and everything else apart. */
export async function changedFiles(root: string): Promise<string[]> {
	const r = await exec(["git", "status", "--porcelain=v1", "-uall"], {
		cwd: root,
		env: cleanEnv(),
		timeoutMs: 30_000,
	});
	return r.stdout
		.split("\n")
		.filter(Boolean)
		.map((l) =>
			l
				.slice(3)
				.replace(/^"|"$/g, "")
				.replace(/.* -> /, "")
		)
		.filter(
			(f) =>
				!f.startsWith("node_modules/") && !f.startsWith(".svelte-kit/") && !f.startsWith(".audit/")
		);
}

// ── Codex: its own HOME and CODEX_HOME per run, never the user's ────────────────────────────────────────────

const REAL_CODEX = join(homedir(), ".codex");

/**
 * A temp HOME for a Codex run. Codex reads user-level skills from `$HOME/.agents/skills` whatever `CODEX_HOME`
 * says, so the run gets a HOME with no skills, no `AGENTS.md` and no config of the user's; `.codex/config.toml`
 * holds the model of the run and, in `with`, the MCP server. The user's login is linked in (not copied: a token
 * the CLI refreshes must stay one file). A login shell finds `PATH` again through `.zshenv` and `.zprofile`.
 */
export function makeCodexHome(home: string, spec: ModelSpec, root: string, withMcp: boolean) {
	const dir = join(home, ".codex");
	mkdirSync(dir, { recursive: true });
	const lines = [`model = "${spec.model}"`];
	if (spec.effort) lines.push(`model_reasoning_effort = "${spec.effort}"`);
	if (withMcp)
		lines.push(
			"",
			"[mcp_servers.codeatlas-ui]",
			`command = "${join(root, "node_modules/.bin/ca-ui-mcp")}"`,
			"args = []"
		);
	writeFileSync(join(dir, "config.toml"), `${lines.join("\n")}\n`);
	const path = `export PATH="${process.env.PATH}"\n`;
	writeFileSync(join(home, ".zshenv"), path);
	writeFileSync(join(home, ".zprofile"), path);
	if (existsSync(join(REAL_CODEX, "auth.json")))
		symlinkSync(join(REAL_CODEX, "auth.json"), join(dir, "auth.json"));
}

/**
 * Remove a temp Codex HOME. If the CLI replaced the linked login with a refreshed file, that file is the
 * newer token: put it back, or the user's own login would be left holding a rotated-out one.
 */
export function dropCodexHome(home: string): string | undefined {
	let warning: string | undefined;
	const auth = join(home, ".codex", "auth.json");
	try {
		if (existsSync(auth) && !lstatSync(auth).isSymbolicLink()) {
			mkdirSync(dirname(join(REAL_CODEX, "auth.json")), { recursive: true });
			copyFileSync(auth, join(REAL_CODEX, "auth.json"));
			warning =
				"codex refreshed its login during a run; the new auth.json was written back to ~/.codex/auth.json";
		}
	} finally {
		rmSync(home, { recursive: true, force: true });
	}
	return warning;
}
