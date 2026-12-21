import { cpSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import type { Git } from "../../src/cli/check/run.ts";
import { tmpDir } from "../_helpers/tmp";

/** A project directory with `files`; `dependsOnPackage` gives it `@codeatlasdev/ui` as a dependency (hooks call node_modules). */
export function agentProject(files: Record<string, string> = {}, dependsOnPackage = true): string {
	const root = tmpDir("ca-agents-");
	const all: Record<string, string> = {
		"package.json": JSON.stringify({
			devDependencies: {
				"@sveltejs/kit": "^2.0.0",
				...(dependsOnPackage ? { "@codeatlasdev/ui": "^4.0.0" } : {}),
			},
		}),
		...files,
	};
	for (const [path, content] of Object.entries(all)) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), content);
	}
	return root;
}

/** A small skills source: the router with one playbook and the two commands. */
export function fakeSkills(): string {
	const dir = tmpDir("ca-skills-");
	const skills: Record<string, string> = {
		"codeatlas-ui/SKILL.md": "---\nname: codeatlas-ui\ndescription: Use when x\n---\n# router\n",
		"codeatlas-ui/playbooks/critique.md": "# critique\n",
		"ca-build-screen/SKILL.md":
			"---\nname: ca-build-screen\ndescription: Use when x\n---\n# build\n",
		"ca-audit/SKILL.md": "---\nname: ca-audit\ndescription: Use when x\n---\n# audit\n",
		"codeatlas-writing/SKILL.md":
			"---\nname: codeatlas-writing\ndescription: Use when x\n---\n# writing\n",
	};
	for (const [path, content] of Object.entries(skills)) {
		mkdirSync(dirname(join(dir, path)), { recursive: true });
		writeFileSync(join(dir, path), content);
	}
	return dir;
}

/** Installs `skillsDir` as the skills of `@codeatlasdev/ui` in `dir`'s `node_modules`; returns that skills directory. */
export function installPackageSkills(dir: string, skillsDir: string): string {
	const pkg = join(dir, "node_modules/@codeatlasdev/ui");
	cpSync(skillsDir, join(pkg, "skills"), { recursive: true });
	writeFileSync(join(pkg, "package.json"), '{"name":"@codeatlasdev/ui","version":"9.9.9"}\n');
	return join(pkg, "skills");
}

/** Every file under `root` (relative, `/`-separated) with its content, `.git` and `node_modules` left out. */
export function snapshot(root: string): Record<string, string> {
	const out: Record<string, string> = {};
	const walk = (dir: string, prefix: string) => {
		for (const e of readdirSync(dir, { withFileTypes: true })) {
			if (e.name === ".git" || e.name === "node_modules") continue;
			const abs = join(dir, e.name);
			if (e.isDirectory()) walk(abs, `${prefix}${e.name}/`);
			else if (statSync(abs).isFile()) out[`${prefix}${e.name}`] = readFileSync(abs, "utf8");
		}
	};
	walk(root, "");
	return out;
}

export const read = (root: string, path: string) => readFileSync(join(root, path), "utf8");
export const write = (root: string, path: string, content: string) => {
	mkdirSync(dirname(join(root, path)), { recursive: true });
	writeFileSync(join(root, path), content);
};

/** `git` for `check`: the files `diff` reports as changed, the ones `ls-files` lists (all of them minus `changed` are old). */
export function fakeGit(all: () => string[], changed: () => string[]): Git {
	return (args) => (args[0] === "diff" ? changed() : args.includes("--others") ? [] : all());
}

const prop = (name: string) => ({ name, type: "string", optional: true });
/** A one-component library: `Button` with `variant` and `size`. */
export const catalog = buildCatalog({
	manifest: {
		components: [
			{
				name: "Button",
				import: "@codeatlasdev/ui",
				source: "Button.svelte",
				props: ["variant", "size", "class"].map(prop),
				snippets: [prop("children")],
				classes: [],
				styling: { parts: [] },
				tokens: [],
				rest: ["button"],
			} as never,
		],
		exports: [],
		entryNames: { "@codeatlasdev/ui": [] },
	},
	parts: { components: [] },
	packageExports: ["."],
	utilitiesCss: "",
});

export const BAD = `<script>\n  import { Button } from "@codeatlasdev/ui";\n</script>\n<Button varient="x">{m.go}</Button>\n`;
export const GOOD = `<script>\n  import { Button } from "@codeatlasdev/ui";\n</script>\n<Button variant="filled">{m.go}</Button>\n`;
