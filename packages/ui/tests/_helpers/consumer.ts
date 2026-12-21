import { cpSync, existsSync, mkdirSync, readdirSync, realpathSync, symlinkSync } from "node:fs";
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
