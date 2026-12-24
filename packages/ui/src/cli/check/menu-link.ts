/** `menu-item-goto` (#2587): a menu entry whose whole handler is `goto(x)` is a link that is not one. */
import type { Report } from "./styling.ts";

interface Expression {
	type: string;
	body?: Expression | Expression[];
	expression?: Expression;
	argument?: Expression;
	callee?: { name?: string };
	arguments?: unknown[];
}

/** `goto(x)` behind `await`, `void`, braces or `return`; with options (`replaceState`) `href` would not do the same. */
function onlyGoes(node: Expression | undefined): boolean {
	if (!node) return false;
	if (node.type === "BlockStatement") {
		const [only, ...more] = node.body as Expression[];
		return more.length === 0 && onlyGoes(only);
	}
	if (node.type === "ExpressionStatement") return onlyGoes(node.expression);
	if (
		node.type === "AwaitExpression" ||
		node.type === "UnaryExpression" ||
		node.type === "ReturnStatement"
	)
		return onlyGoes(node.argument);
	return (
		node.type === "CallExpression" && node.callee?.name === "goto" && node.arguments?.length === 1
	);
}

export function checkMenuLink(attribute: { start: number; value?: unknown }, report: Report): void {
	const value = (Array.isArray(attribute.value) ? attribute.value[0] : attribute.value) as
		| { expression?: Expression }
		| undefined;
	const handler = value?.expression;
	if (handler?.type !== "ArrowFunctionExpression" && handler?.type !== "FunctionExpression") return;
	if (!onlyGoes(handler.body as Expression)) return;
	report(
		"menu-item-goto",
		attribute.start,
		"`DropdownMenuItem` calls `goto` from `onclick`",
		"Write `href` on the item: it is a real link (Cmd and middle click, copy address) and still a menu item."
	);
}
