/** What the JSDoc of an exported function, store or constant tells an agent: the prose and the `@example`. */
import ts from "typescript";
import { docProse } from "./ast.ts";

export interface ExportDoc {
	/** First paragraph, before any `@tag`. */
	description?: string;
	/** The first `@example`, as code: no fence, one alternative per line. */
	example?: string;
}

/**
 * The code of the first `@example` of a JSDoc block. It is written fenced, or as inline code with ` · ` between
 * the alternatives.
 */
export function docExample(block: string): string | undefined {
	const lines = block
		.replace(/^\/\*\*|\*\/$/g, "")
		.split("\n")
		.map((l) => l.replace(/^\s*\* ?/, "").trimEnd());
	const at = lines.findIndex((l) => l.trim().startsWith("@example"));
	if (at < 0) return undefined;
	const rest = [lines[at].trim().slice("@example".length).trim(), ...lines.slice(at + 1)];
	const end = rest.findIndex((l, i) => i > 0 && /^@\w+/.test(l));
	const body = (end < 0 ? rest : rest.slice(0, end)).join("\n").trim();
	const fenced = /```\w*\n([\s\S]*?)\n```/.exec(body);
	const code = fenced
		? fenced[1]
		: body
				.split(/` · `/)
				.map((s) => s.replace(/^`|`$/g, ""))
				.join("\n");
	return code || undefined;
}

/** The JSDoc attached to a declaration (a variable's sits on its statement). */
export function exportDoc(decl: ts.Declaration, sf: ts.SourceFile): ExportDoc {
	let node: ts.Node = decl;
	if (ts.isBindingElement(node)) {
		while (!ts.isVariableDeclaration(node)) node = node.parent;
	}
	if (ts.isVariableDeclaration(node)) node = node.parent.parent;
	const block = ts.getJSDocCommentsAndTags(node).find(ts.isJSDoc)?.getText(sf);
	if (!block) return {};
	const description = docProse(block);
	const example = docExample(block);
	return { ...(description ? { description } : {}), ...(example ? { example } : {}) };
}
