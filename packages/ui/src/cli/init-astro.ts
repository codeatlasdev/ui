// init on Astro: the integration, the theme file and the layout that imports the CSS.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASTRO_RUNTIME_NOTE } from "./init-runtime.ts";
import {
	addImport,
	agentsStep,
	ASTRO_THEME_TS,
	existingThemeSpec,
	readDeps,
	type Step,
	themeStep,
	VIEWPORT,
} from "./init-shared.ts";

function astroConfigPatch(src: string, themeSpec: string): string | null {
	const hasCaUI = src.includes("caUI(");
	// The components are Svelte: without the Svelte integration they do not render (#273).
	const hasSvelte = /\bsvelte\s*\(/.test(src);
	if (hasCaUI && hasSvelte) return src;
	const m = src.match(/integrations:\s*\[/);
	if (!m || m.index === undefined) return null;
	const at = m.index + m[0].length;
	const rest = src.slice(at);
	const items = [hasCaUI ? "" : "caUI(theme)", hasSvelte ? "" : "svelte()"].filter(Boolean);
	let next = `${src.slice(0, at)}${items.join(", ")}${/^\s*\]/.test(rest) ? "" : ", "}${rest}`;
	if (!hasSvelte) next = addImport(next, 'import svelte from "@astrojs/svelte";');
	if (!hasCaUI) {
		next = addImport(next, 'import { caUI } from "@codeatlasdev/ui/astro";');
		next = addImport(next, `import { theme } from "${themeSpec}";`);
	}
	return next;
}

/** `@astrojs/svelte` is a peer the user installs: init edits the config but cannot run the package manager. */
export function astroNotes(root: string): string[] {
	if (readDeps(root)?.["@astrojs/svelte"]) return [];
	return [
		"@astrojs/svelte is not in package.json, and the components need it. Install it with `npx astro add svelte`.",
	];
}

const ASTRO_LAYOUT = `---
import "@codeatlasdev/ui/styles/global.css";
---
<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="${VIEWPORT}" />
		<title>My app</title>
	</head>
	<body>
		<slot />
	</body>
</html>
`;

function astroLayoutPatch(src: string): string | null {
	let out = src;
	if (!out.includes("@codeatlasdev/ui/styles/global.css")) {
		const fm = out.match(/^---\n/);
		out = fm
			? out.replace(/^---\n/, '---\nimport "@codeatlasdev/ui/styles/global.css";\n')
			: `---\nimport "@codeatlasdev/ui/styles/global.css";\n---\n${out}`;
	}
	if (!out.includes("viewport-fit=cover")) {
		const m = out.match(/<meta\s+name="viewport"\s+content="[^"]*"\s*\/?>/);
		if (m) out = out.replace(m[0], `<meta name="viewport" content="${VIEWPORT}" />`);
	}
	return out;
}

/** First `.astro` file under src/layouts that renders `<html>`: the document shell to patch. */
function findAstroLayout(root: string): string | null {
	const dir = join(root, "src/layouts");
	if (!existsSync(dir)) return null;
	for (const f of readdirSync(dir)) {
		if (f.endsWith(".astro") && /<html[\s>]/.test(readFileSync(join(dir, f), "utf8")))
			return `src/layouts/${f}`;
	}
	return null;
}

export function astroSteps(root: string): Step[] {
	const configName =
		["astro.config.mjs", "astro.config.ts", "astro.config.js", "astro.config.mts"].find((f) =>
			existsSync(join(root, f))
		) ?? "astro.config.mjs";
	const layout = findAstroLayout(root);
	const existing = existingThemeSpec(root, [configName], "src/theme.ts");
	return [
		themeStep("src/theme.ts", ASTRO_THEME_TS, existing),
		{
			path: configName,
			patch: (src) => astroConfigPatch(src, existing ?? "./src/theme.ts"),
			manual:
				'Add caUI(theme) from "@codeatlasdev/ui/astro" and svelte() from "@astrojs/svelte" to `integrations`.',
		},
		layout
			? {
					path: layout,
					patch: astroLayoutPatch,
					manual: `Import "@codeatlasdev/ui/styles/global.css" and set the viewport to "${VIEWPORT}".`,
					changeNote: ASTRO_RUNTIME_NOTE,
				}
			: { path: "src/layouts/Base.astro", create: ASTRO_LAYOUT, changeNote: ASTRO_RUNTIME_NOTE },
		agentsStep(),
	];
}
