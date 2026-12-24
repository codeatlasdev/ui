// Writes dist/templates.json. The screens live in site/, which only the repository has: a build from the published
// package keeps the file it shipped with.
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PKG, ROOT } from "./build-inputs.ts";

const site = join(ROOT, "site/src");
if (existsSync(join(site, "templates"))) {
	const { buildTemplates } = await import("./templates.ts");
	const catalog = buildTemplates(site.replaceAll("\\", "/"));
	writeFileSync(join(PKG, "dist/templates.json"), JSON.stringify(catalog));
	console.log(`templates: ${catalog.templates.length}`);
}
