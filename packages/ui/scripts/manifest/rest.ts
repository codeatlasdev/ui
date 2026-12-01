/**
 * Rest target of a component (#1066): which element receives the attributes the component does not own
 * (`data-testid`, `id`, `aria-*`, handlers). A component forwards when its `$props()` destructure ends in
 * `...rest` and the template spreads that binding (`<span {...rest}>`). A spread on another component is
 * followed into that component's own source, so a wrapper reports the element at the end of the chain.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parse } from "svelte/compiler";
import ts from "typescript";
import { collectExports, type Found } from "./entries.ts";
import { API_ENTRIES, LIB } from "./paths.ts";

interface Node {
	type?: string;
	name?: string;
	attributes?: { type: string; expression?: { type: string; name?: string } }[];
	[key: string]: unknown;
}

/** The `...name` binding of the `$props()` destructure, or undefined when the component keeps no rest. */
function restBinding(script: string): string | undefined {
	const sf = ts.createSourceFile("c.ts", script, ts.ScriptTarget.ESNext, true);
	let found: string | undefined;
	const visit = (n: ts.Node) => {
		if (found) return;
		if (
			ts.isVariableDeclaration(n) &&
			ts.isObjectBindingPattern(n.name) &&
			n.initializer &&
			ts.isCallExpression(n.initializer) &&
			n.initializer.expression.getText(sf) === "$props"
		) {
			const last = n.name.elements[n.name.elements.length - 1];
			if (last?.dotDotDotToken) found = last.name.getText(sf);
		} else ts.forEachChild(n, visit);
	};
	visit(sf);
	return found;
}

/** Local names the rest binding travels under: itself and any `const x = $derived(... rest ...)` of the script. */
function restNames(script: string, rest: string): Set<string> {
	const names = new Set([rest]);
	const sf = ts.createSourceFile("c.ts", script, ts.ScriptTarget.ESNext, true);
	for (const st of sf.statements) {
		if (!ts.isVariableStatement(st)) continue;
		for (const d of st.declarationList.declarations)
			if (
				ts.isIdentifier(d.name) &&
				d.initializer?.getText(sf).startsWith("$derived") &&
				new RegExp(`\\b${rest}\\b`).test(d.initializer.getText(sf))
			)
				names.add(d.name.text);
	}
	return names;
}

/** `import X from "./X.svelte"` bindings of the instance script, as local name to absolute file. */
function svelteImports(script: string, dir: string): Map<string, string> {
	const out = new Map<string, string>();
	const sf = ts.createSourceFile("c.ts", script, ts.ScriptTarget.ESNext, true);
	for (const st of sf.statements) {
		if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue;
		const spec = st.moduleSpecifier.text;
		const local = st.importClause?.name?.text;
		if (local && spec.startsWith(".") && spec.endsWith(".svelte"))
			out.set(local, resolve(dir, spec));
	}
	return out;
}

/** Every element or component node of a template, in source order. */
function* elements(node: unknown): Generator<Node> {
	if (Array.isArray(node)) for (const n of node) yield* elements(n);
	else if (node && typeof node === "object") {
		const n = node as Node;
		if (n.type === "RegularElement" || n.type === "Component" || n.type === "SvelteElement")
			yield n;
		for (const [k, v] of Object.entries(n))
			if (k !== "parent" && v && typeof v === "object") yield* elements(v);
	}
}

/** The docs line for a rest target list: ``Forwards other attributes to `<span>`.`` (`svelte:element` reads as its root element). */
export function restLine(targets: readonly string[]): string {
	const tags = targets.map((t) => (t === "svelte:element" ? "its root element" : `\`<${t}>\``));
	return `Forwards other attributes to ${tags.join(" or ")}.`;
}

const cache = new Map<string, string[] | undefined>();

/**
 * Elements the rest props of the component at `file` end on: tag names (`span`), `svelte:element` for a
 * dynamic tag, or the component name when the component spread on does not forward (or cannot be followed).
 * `undefined`: the component does not take the rest.
 */
export function restTargets(file: string, depth = 0): string[] | undefined {
	if (cache.has(file)) return cache.get(file);
	cache.set(file, undefined);
	if (depth > 6 || !existsSync(file)) return undefined;
	const src = readFileSync(file, "utf8");
	const ast = parse(src, { modern: true }) as unknown as {
		instance?: { content: { start: number; end: number } };
		fragment: unknown;
	};
	if (!ast.instance) return undefined;
	const script = src.slice(ast.instance.content.start, ast.instance.content.end);
	const binding = restBinding(script);
	if (!binding) return undefined;
	const rest = restNames(script, binding);
	const imports = svelteImports(script, dirname(file));
	const out: string[] = [];
	for (const el of elements(ast.fragment)) {
		const spreads = el.attributes?.some(
			(a) =>
				a.type === "SpreadAttribute" &&
				a.expression?.type === "Identifier" &&
				rest.has(a.expression.name ?? "")
		);
		if (!spreads || !el.name) continue;
		if (el.type !== "Component") {
			out.push(el.name === "svelte:element" ? "svelte:element" : el.name);
			continue;
		}
		const inner = imports.get(el.name);
		const next = inner ? restTargets(inner, depth + 1) : undefined;
		out.push(...(next ?? [el.name]));
	}
	const result = [...new Set(out)];
	cache.set(file, result.length ? result : undefined);
	return cache.get(file);
}

/** Rest targets of every exported component, by name: what the docs print under a component's Props table. */
export function componentRestTargets(): Map<string, string[]> {
	const found: Found[] = [];
	for (const [entry, file] of Object.entries(API_ENTRIES)) collectExports(file, entry, found);
	const out = new Map<string, string[]>();
	for (const f of found) {
		const targets = restTargets(join(LIB, f.file));
		if (targets) out.set(f.name, targets);
	}
	return out;
}
