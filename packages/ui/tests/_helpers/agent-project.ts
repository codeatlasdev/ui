/** A git project wired with `init --agents`, for the tests that drive the built CLI or a real agent in it. */
import { afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { initAgents } from "../../src/cli/agents/index.ts";

const PKG = join(import.meta.dir, "../..");
export const BIN = join(PKG, "dist/bin/codeatlas-ui.js");
const made: string[] = [];
export const dir = (prefix: string) => {
	const d = mkdtempSync(join(tmpdir(), prefix));
	made.push(d);
	return d;
};
afterAll(() => {
	for (const d of made) rmSync(d, { recursive: true, force: true });
});

export const put = (root: string, path: string, text: string) => {
	mkdirSync(dirname(join(root, path)), { recursive: true });
	writeFileSync(join(root, path), text);
};
export const sh = (cwd: string, command: string, env: Record<string, string> = {}) => {
	const r = Bun.spawnSync(["sh", "-c", command], { cwd, env: { ...process.env, ...env } });
	return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
};

export const BAD = `<script>\n  import { Button } from "@codeatlasdev/ui";\n</script>\n<Button varient="filled">Save</Button>\n`;

/** A git project that depends on the package: `node_modules/.bin/codeatlas-ui` is the built bin. */
export function project(): string {
	const root = dir("ca-agents-e2e-");
	put(
		root,
		"package.json",
		JSON.stringify({ devDependencies: { "@sveltejs/kit": "^2", "@codeatlasdev/ui": "*" } })
	);
	put(root, "src/old.svelte", BAD);
	mkdirSync(join(root, "node_modules/.bin"), { recursive: true });
	symlinkSync(BIN, join(root, "node_modules/.bin/codeatlas-ui"));
	sh(root, "git init -q . && git add -A && git -c user.email=a@b -c user.name=n commit -qm init");
	return root;
}

export const setup = (root: string, agents: string[]) =>
	initAgents(root, { agents, write: true, env: { home: "", path: "" }, log: () => {} });
