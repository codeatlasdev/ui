import { join } from "node:path";

/**
 * Paths of the local `.css` sheets a component in `dir` imports (`import "./sheet.css"`, either quote). The one
 * parser for the manifest's styling (parts, variables) and the breakpoints table, so a component's CSS is the
 * same set of files for both.
 */
export function importedCssPaths(src: string, dir: string): string[] {
	return [...src.matchAll(/import\s+['"](\.[^'"]+\.css)['"]/g)].map((m) => join(dir, m[1] ?? ""));
}
