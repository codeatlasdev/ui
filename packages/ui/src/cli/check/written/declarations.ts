// What a script declares and imports, for the checks of how a screen is written.
import { type Node, walk } from "./tree.ts";

const ICON_SOURCE = /lucide|icons|\.svg($|\?)|^~icons\//;

/** A list the file does not get at run time: a literal, an import, or a copy or a filter of one. */
export function isFixed(list: Node, fixed: ReadonlySet<string>): boolean {
	let at: Node | undefined = list;
	while (at) {
		if (at.type === "ArrayExpression" || at.type === "ObjectExpression") return true;
		if (at.type === "Identifier") return fixed.has(at.name!);
		// `X.items`, `X.filter(..)`, `Object.entries(X)`.
		if (at.type === "CallExpression")
			at = at.callee.object?.name === "Object" ? at.arguments[0] : at.callee;
		else at = at.object ?? at.expression;
	}
	return false;
}

/** What the script declares and imports, for the checks above. */
export function declarations(scripts: Node[]) {
	const icons = new Set<string>();
	const fixed = new Set<string>();
	const state = new Set<string>();
	const functions = new Map<string, Node>();
	for (const script of scripts)
		walk(script, (n) => {
			if (n.type === "ImportDeclaration" && ICON_SOURCE.test(n.source.value))
				for (const s of n.specifiers) icons.add(s.local.name);
			if (n.type === "FunctionDeclaration" && n.id) functions.set(n.id.name, n);
			if (n.type === "ImportDeclaration") for (const s of n.specifiers) fixed.add(s.local.name);
			if (n.type !== "VariableDeclarator" || n.id.type !== "Identifier") return;
			let init = n.init as Node | undefined;
			while (init && /^TS(As|Satisfies)Expression$/.test(init.type)) init = init.expression;
			if (!init) return;
			// `const` in source order: a list built from a fixed one is fixed (`$state` and `$derived` are not).
			const rune =
				init.type === "CallExpression" ? (init.callee.name ?? init.callee.object?.name) : "";
			if (!rune?.startsWith("$") && isFixed(init, fixed)) fixed.add(n.id.name);
			if (/FunctionExpression$/.test(init.type)) functions.set(n.id.name, init);
			const callee = init.type === "CallExpression" ? init.callee : undefined;
			if ((callee?.name ?? callee?.object?.name) === "$state") state.add(n.id.name);
		});
	return { icons, fixed, state, functions };
}
