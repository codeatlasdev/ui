/**
 * A toolbar with a Copy button over each Markdown code block (#2801). Written at build time, so nothing moves when
 * the page's script (components/docs/code-copy.ts) starts. `<Demo>` writes the same markup around its source.
 * A long listing is folded, so a page of recipes is read by its text and not scrolled past file by file.
 * Docs files only: no other page that renders Markdown loads the script.
 */
interface Node {
	type: string;
	tagName?: string;
	value?: string;
	properties?: Record<string, unknown>;
	children?: Node[];
	/** The tag name of an element written in MDX. */
	name?: string;
}
interface Ctx {
	fileURL?: URL;
	textContent(node: Node): string;
	parent(node: Node): Node | undefined;
	replaceNode(node: Node, replacement: Node): void;
	insertBefore(node: Node, sibling: Node): void;
}

const element = (
	tagName: string,
	properties: Record<string, unknown>,
	children: Node[] = []
): Node => ({
	type: "element",
	tagName,
	properties,
	children,
});
const text = (value: string): Node => ({ type: "text", value });

/** A listing longer than this starts folded, as the source of a `<Demo>` does. */
const FOLD_OVER_LINES = 20;
/** The file a listing names in its first line: `// src/a.ts`, `<!-- src/A.svelte -->`. */
const FILE_COMMENT = /^\s*(?:\/\/|<!--|\/\*|#)\s*([\w.@+\-/()[\]]+\.\w+)/;

export const caCodeCopy = () => ({
	name: "ca-code-copy",
	element: {
		filter: ["pre"],
		visit(node: Node, ctx: Ctx) {
			if (ctx.fileURL && !ctx.fileURL.pathname.includes("/content/docs/")) return;
			const language = node.properties?.dataLanguage;
			const name = typeof language === "string" ? language : "";
			const bar = element("div", { className: ["code-block__bar"] }, [
				element("span", { className: ["code-block__lang"] }, name ? [text(name)] : []),
				element(
					"button",
					{ type: "button", className: ["code-block__copy"], ariaLabel: "Copy code" },
					[text("Copy")]
				),
			]);
			const code = ctx.textContent(node).trimEnd();
			const lines = code.split("\n").length;
			// `<OpenCode>` around a listing keeps it open: the listing is what the page is for.
			const open = ctx.parent(node)?.name === "OpenCode";
			if (lines <= FOLD_OVER_LINES || open) return ctx.insertBefore(node, bar);
			const file = FILE_COMMENT.exec(code)?.[1];
			const summary = element("summary", {}, [
				text(`${file ? `${file}, ` : ""}${lines} lines of ${name}`),
			]);
			ctx.replaceNode(node, element("details", { className: ["fold"] }, [summary, bar, node]));
		},
	},
});
