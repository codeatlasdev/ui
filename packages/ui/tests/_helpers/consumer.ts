import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	realpathSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** The package root, and whether `dist` holds a build to install. */
export const PKG = join(import.meta.dir, "../..");
export const NM = join(PKG, "node_modules");
export const built = existsSync(join(PKG, "dist/bin/codeatlas-ui.js"));

/** `vite build` in `root` with the library's own Vite: the exit code and everything it printed. */
export async function viteBuild(root: string): Promise<{ code: number; text: string }> {
	const p = Bun.spawn([join(NM, ".bin/vite"), "build"], {
		cwd: root,
		stdout: "pipe",
		stderr: "pipe",
	});
	const [out, err] = await Promise.all([
		new Response(p.stdout).text(),
		new Response(p.stderr).text(),
	]);
	return { code: await p.exited, text: `${out}\n${err}` };
}

/**
 * A consumer's `node_modules` in `root`: the BUILT package as a copy (as npm installs it) and every other package of
 * the library's own `node_modules` as a link, but the ones in `without` (to build without an optional peer).
 */
export function installBuilt(root: string, without: string[] = []): void {
	const nm = join(root, "node_modules");
	mkdirSync(join(nm, "@codeatlasdev/ui"), { recursive: true });
	cpSync(join(PKG, "dist"), join(nm, "@codeatlasdev/ui/dist"), { recursive: true });
	cpSync(join(PKG, "package.json"), join(nm, "@codeatlasdev/ui/package.json"));
	for (const name of readdirSync(NM)) {
		if (name === ".bin" || name === ".cache" || without.includes(name)) continue;
		if (!name.startsWith("@")) {
			symlinkSync(realpathSync(join(NM, name)), join(nm, name));
			continue;
		}
		mkdirSync(join(nm, name), { recursive: true });
		for (const sub of readdirSync(join(NM, name)))
			if (!existsSync(join(nm, name, sub)))
				symlinkSync(realpathSync(join(NM, name, sub)), join(nm, name, sub));
	}
}

const SPA = {
	"package.json": JSON.stringify({
		name: "spa-fixture",
		type: "module",
		dependencies: { "@codeatlasdev/ui": "*", svelte: "^5" },
		devDependencies: { vite: "*", "@sveltejs/vite-plugin-svelte": "*" },
	}),
	"vite.config.ts": `import { svelte } from "@sveltejs/vite-plugin-svelte";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({\n\tplugins: [svelte()],\n});\n`,
	"index.html": `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>x</title></head>\n<body><div id="app"></div><script type="module" src="/src/main.ts"></script></body>\n</html>\n`,
	"src/main.ts": `import { mount } from "svelte";\nimport App from "./App.svelte";\n\nmount(App, { target: document.getElementById("app")! });\n`,
};

/** A plain Vite + Svelte 5 app in a temp folder, set up by the BUILT `codeatlas-ui init --write`. The caller removes it. */
export function spaApp(app: string, without: string[] = []): string {
	const root = mkdtempSync(join(tmpdir(), "ca-spa-"));
	installBuilt(root, without);
	mkdirSync(join(root, "src"));
	for (const [path, content] of Object.entries({ ...SPA, "src/App.svelte": app }))
		writeFileSync(join(root, path), content);
	const init = Bun.spawnSync(["bun", join(PKG, "dist/bin/codeatlas-ui.js"), "init", "--write"], {
		cwd: root,
	});
	if (init.exitCode !== 0) throw new Error(`init failed: ${init.stdout}${init.stderr}`);
	return root;
}
