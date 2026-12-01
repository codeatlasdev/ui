/** Entry-point parsing: which `.svelte` files each public entry exports as components. */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import ts from "typescript";
import { LIB } from "./paths.ts";

export interface Found {
	name: string;
	file: string;
	entry: string;
}

/** Resolve `export { default as X } from "./a.svelte"` and `export { X } from "./index.js"` (recursively). */
export function collectExports(
	entryFile: string,
	entry: string,
	out: Found[],
	seen = new Set<string>()
) {
	const abs = join(LIB, entryFile);
	if (seen.has(abs) || !existsSync(abs)) return;
	seen.add(abs);
	const sf = ts.createSourceFile(abs, readFileSync(abs, "utf8"), ts.ScriptTarget.ESNext, true);
	const dir = dirname(abs);
	for (const st of sf.statements) {
		if (!ts.isExportDeclaration(st) || st.isTypeOnly || !st.moduleSpecifier) continue;
		if (!ts.isStringLiteral(st.moduleSpecifier) || !st.exportClause) continue;
		if (!ts.isNamedExports(st.exportClause)) continue;
		const spec = st.moduleSpecifier.text;
		if (!spec.startsWith(".")) continue;
		if (spec.endsWith(".svelte")) {
			for (const el of st.exportClause.elements) {
				if (el.isTypeOnly) continue;
				if ((el.propertyName ?? el.name).text === "default")
					out.push({ name: el.name.text, file: relative(LIB, join(dir, spec)), entry });
			}
		} else if (/\/index\.js$/.test(spec) || spec.endsWith("index")) {
			// Re-export of named bindings coming from a sub-barrel (Table, Date): follow it,
			// keeping only the names this entry re-exports.
			const names = new Set(
				st.exportClause.elements.filter((e) => !e.isTypeOnly).map((e) => e.name.text)
			);
			const sub: Found[] = [];
			collectExports(relative(LIB, join(dir, spec.replace(/\.js$/, ".ts"))), entry, sub, seen);
			for (const f of sub) if (names.has(f.name)) out.push(f);
		}
	}
}
