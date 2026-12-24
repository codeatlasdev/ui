/** The functions a component instance exports (`bind:this`), for the manifest and the skill references. */
import ts from "typescript";
import { jsDoc, oneLine } from "./ast.ts";
import { requiredTokens } from "./styling.ts";

export interface ManifestMethod {
	name: string;
	/** As called on a `bind:this` reference: `play()`. */
	signature: string;
	description?: string;
}

/** `export function f` and `export { f }` of the instance script (not of `<script module>`). */
export function instanceMethods(src: string): ManifestMethod[] {
	const out: ManifestMethod[] = [];
	for (const [, attrs, body] of src.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
		if (/\bmodule\b/.test(attrs)) continue;
		const sf = ts.createSourceFile("c.ts", body, ts.ScriptTarget.ESNext, true);
		const local = new Map<string, ts.FunctionDeclaration>();
		const exported: string[] = [];
		for (const st of sf.statements)
			if (ts.isFunctionDeclaration(st) && st.name) {
				local.set(st.name.text, st);
				if (st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
					exported.push(st.name.text);
			} else if (
				ts.isExportDeclaration(st) &&
				st.exportClause &&
				ts.isNamedExports(st.exportClause)
			)
				exported.push(...st.exportClause.elements.map((e) => e.name.text));
		for (const name of exported) {
			const fn = local.get(name);
			if (!fn) continue;
			const params = fn.parameters.map((p) => oneLine(p.getText(sf))).join(", ");
			const doc = jsDoc(fn);
			out.push({ name, signature: `${name}(${params})`, ...(doc ? { description: doc } : {}) });
		}
	}
	return out;
}

/** What an instance and its CSS ask of the caller, each left out when there is none. */
export interface ComponentExtras {
	/** Functions the instance exports, called through `bind:this`. */
	methods?: ManifestMethod[];
	/** Every `--ca-*` the component's CSS reads with no fallback: a host without the library's stylesheet sets them. */
	requires?: string[];
}

export function componentExtras(src: string, css: string): ComponentExtras {
	const methods = instanceMethods(src);
	const requires = requiredTokens(css);
	return { ...(methods.length ? { methods } : {}), ...(requires.length ? { requires } : {}) };
}
