import { type AST, parse } from "svelte/compiler";

/**
 * The one place the CLI parses a component into the modern AST (`check` and the guard). An object, so a test can
 * swap `parse` for one that counts the reads every walker makes on the tree: the work of the check measured
 * exactly, where a timer measured the machine (#1639).
 */
export const svelteParser = {
	parse: (src: string): AST.Root => parse(src, { modern: true }),
};
