/** Lets TypeScript read the types a component exports from its own file (#2425): `import type { KanbanColumn } from "./Kanban.svelte"`. */
import ts from "typescript";

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;

/** The `X.svelte` behind `X.svelte.ts`, the name TypeScript looks for; undefined for a real `.svelte.ts` file. */
export const svelteOf = (file: string): string | undefined =>
	file.endsWith(".svelte.ts") && !ts.sys.fileExists(file) && ts.sys.fileExists(file.slice(0, -3))
		? file.slice(0, -3)
		: undefined;

/** The imports and the types of an instance script: Svelte exports its types too, and nothing else of it can be imported. */
function typesOf(script: string): string {
	const sf = ts.createSourceFile("instance.ts", script, ts.ScriptTarget.ESNext, true);
	return sf.statements
		.filter(
			(s) =>
				ts.isImportDeclaration(s) || ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s)
		)
		.map((s) => s.getFullText(sf))
		.join("\n");
}

/** A component as the module other files import from. */
function moduleOf(source: string): string {
	const scripts = [...source.matchAll(SCRIPT)].map(([, attributes, code]) =>
		/\bmodule\b/.test(attributes) ? code : typesOf(code)
	);
	return `${scripts.join("\n")}\ndeclare const component: import("svelte").Component;\nexport default component;\n`;
}

/** A compiler host for which `X.svelte` is the module it is for the files that import it. */
export function svelteHost(options: ts.CompilerOptions): ts.CompilerHost {
	const host = ts.createCompilerHost(options);
	host.fileExists = (file) => ts.sys.fileExists(file) || svelteOf(file) !== undefined;
	host.readFile = (file) => {
		const component = svelteOf(file);
		return component ? moduleOf(ts.sys.readFile(component) ?? "") : ts.sys.readFile(file);
	};
	return host;
}
