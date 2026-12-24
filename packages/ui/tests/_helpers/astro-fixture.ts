import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import svelte from "../../../../site/node_modules/@astrojs/svelte/dist/index.js";
import { build } from "../../../../site/node_modules/astro/dist/core/index.js";

const ROOT = join(import.meta.dir, "../../../..");
/** The package root as a string literal, for the `from` of an import in a fixture. */
export const UI = JSON.stringify(join(ROOT, "packages/ui/src/lib/index.ts"));

/** The source of an Astro page. */
export const page = (imports: string, body: string) =>
	`---\n${imports}\n---\n<html lang="en"><head><title>x</title></head><body>${body}</body></html>\n`;

type Integrations = NonNullable<Parameters<typeof build>[0]["integrations"]>;

/** Builds an Astro app from `files` (paths under `src/`) inside `site/`, where its packages resolve. */
export async function buildAstro(files: Record<string, string>, integrations: Integrations) {
	const root = mkdtempSync(join(ROOT, "site/.astro-fixture-"));
	const remove = () => rmSync(root, { recursive: true, force: true });
	mkdirSync(join(root, "src/pages"), { recursive: true });
	for (const [file, text] of Object.entries(files)) writeFileSync(join(root, "src", file), text);
	try {
		await build({
			root,
			logLevel: "silent",
			devToolbar: { enabled: false },
			integrations: [svelte(), ...integrations],
		});
	} catch (error) {
		remove();
		throw error;
	}
	return { dist: join(root, "dist"), remove };
}
