// `i18n-literal` waits until the app shows that it translates (#2797): a new app writes plain text on purpose.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isHiddenOrVendor, relPosix, walkFiles } from "./paths.ts";

const TRANSLATORS = /paraglide|@inlang\/|i18n|svelte-intl|@lingui\/|@formatjs\//;
const MESSAGES = /(^|\/)(messages|locales|i18n)(\/|\.(ts|js|json)$)/;
/** The file `init` writes, untouched: the app has not put a text of its own there yet. */
const STOCK =
	/^export const m = \{\s*appTitle: "My app",(\s*offline: \{[^}]*\},)?\s*\} as const;\s*$/;
const USES = /\b(?:setLocale|registerLocale|useMessages)\(|<I18nProvider\b/;

function translates(root: string): boolean {
	const manifest = resolve(root, "package.json");
	if (existsSync(manifest)) {
		const pkg = JSON.parse(readFileSync(manifest, "utf8"));
		const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
		if (deps.some((d) => TRANSLATORS.test(d))) return true;
	}
	const files = walkFiles(root, {
		skip: isHiddenOrVendor,
		test: (name) => /\.(svelte|astro|[cm]?[jt]s|json)$/.test(name),
	});
	return files.some((file) => {
		const path = relPosix(root, file);
		if (MESSAGES.test(path)) return !STOCK.test(readFileSync(file, "utf8"));
		return !path.endsWith(".json") && USES.test(readFileSync(file, "utf8"));
	});
}

export const I18N_QUIET_NOTE =
	'i18n-literal is quiet: the app has no translations yet. To report literal text now, add "rules": { "i18n-literal": "on" } to ui-guard.config.json';

/**
 * Drops the `i18n-literal` findings of an app that does not translate, unless its config turns the rule on.
 * The app is only read when there is such a finding. Returns whether any was dropped.
 */
export function quietI18n(
	result: { findings: { rule: string }[] },
	root: string,
	on: boolean
): boolean {
	if (on || !result.findings.some((f) => f.rule === "i18n-literal") || translates(root))
		return false;
	result.findings = result.findings.filter((f) => f.rule !== "i18n-literal");
	return true;
}
