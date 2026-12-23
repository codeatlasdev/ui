/** The `$props()` declaration of a component and the defaults it destructures. */
import ts from "typescript";
import { propName } from "./ast.ts";

/** Defaults live in the destructuring: `let { size = 'md', value = $bindable('a') } = $props()`. */
export function readDefaults(decl: ts.VariableDeclaration, sf: ts.SourceFile) {
	const defaults = new Map<string, { text?: string; bindable: boolean }>();
	if (!ts.isObjectBindingPattern(decl.name)) return defaults;
	for (const el of decl.name.elements) {
		if (el.dotDotDotToken) continue;
		const key = el.propertyName
			? propName(el.propertyName as ts.PropertyName)
			: (el.name as ts.Identifier).text;
		let text: string | undefined;
		let bindable = false;
		const init = el.initializer;
		if (init) {
			if (ts.isCallExpression(init) && init.expression.getText(sf) === "$bindable") {
				bindable = true;
				text = init.arguments[0]?.getText(sf);
			} else text = init.getText(sf);
		}
		defaults.set(key, { text, bindable });
	}
	return defaults;
}

/** Find `let {...}: T = $props()` in the svelte2tsx output. */
export function findPropsDecl(sf: ts.SourceFile) {
	let found: ts.VariableDeclaration | undefined;
	const visit = (n: ts.Node) => {
		if (found) return;
		if (
			ts.isVariableDeclaration(n) &&
			n.initializer &&
			ts.isCallExpression(n.initializer) &&
			n.initializer.expression.getText(sf) === "$props"
		)
			found = n;
		else ts.forEachChild(n, visit);
	};
	visit(sf);
	return found;
}
