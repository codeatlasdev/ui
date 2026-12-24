import { readFileSync } from "node:fs";

/**
 * Applies a component stylesheet to the happy-dom document, for a test that reads a computed style.
 * happy-dom drops every rule inside `@layer`, so the sheet's `@layer` statement and its
 * `@layer ca.components { … }` wrapper are removed first; the rules stay as written. A `.svelte` url gives the
 * rules of its `<style>` block (the compiled, injected copy keeps the layer). Returns the cleanup.
 */
export function applySheet(url: URL): () => void {
	const source = readFileSync(url, "utf8");
	const sheet = url.pathname.endsWith(".svelte") ? source.split(/<style>|<\/style>/)[1] : source;
	const css = sheet
		.replace(/^@layer [^;{]+;\s*/m, "")
		.replace(/^@layer ca\.components \{([\s\S]*)\}\s*$/m, "$1");
	const style = document.head.appendChild(document.createElement("style"));
	style.textContent = css;
	return () => style.remove();
}
