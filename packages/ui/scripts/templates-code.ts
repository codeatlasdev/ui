// The code `codeatlas-ui template` writes around the screens of the site: their imports, addresses and theme.
import { join, relative } from "node:path/posix";
import { SITE } from "../src/cli/agent-guide.ts";

/** `code`, moved from the folder `from` to the folder `to`, with its relative imports still pointing at the same files. */
export const moveImports = (code: string, from: string, to: string) =>
	code.replace(/(from\s+|import\s+)(["'])(\.[^"']*)\2/g, (_, kw, q, spec) => {
		const path = relative(to, join(from, spec));
		return `${kw}${q}${path.startsWith(".") ? path : `./${path}`}${q}`;
	});

/** The addresses of the site become the reader's, and what only makes sense on the site goes. */
export const forReader = (code: string) =>
	code
		.replace(/\s*<a href="\/templates\/" class="ca-rail-btn"[\s\S]*?<\/a>/, "")
		.replace("ArrowLeft, ", "")
		.replace("Back to templates</Button>", "Back to home</Button>")
		.replace('href="/templates/">Made with', `href="${SITE}/">Made with`)
		.replace(/(["'`])\/templates\//g, "$1/");

/** The component of a screen: its theme while the page is open, then the screen itself. */
export function screen(
	entry: string,
	component: string,
	theme: string | undefined,
	pathname: boolean
) {
	const look = theme
		? `	// The screen wears its own theme while it is open. To keep your app's, delete the theme lines and the <style>.
	const css = themeCSS(defineTheme(theme)).replaceAll(\`[data-preset="\${theme.defaultPreset}"]\`, ":root:root");
	$effect(() => {
		const html = document.documentElement;
		const { style, caStyle } = html.dataset;
		const worn = theme.defaultStyle ?? "solid";
		const wear = () => {
			if (html.dataset.style !== worn) html.dataset.style = html.dataset.caStyle = worn;
		};
		// The app's colour scheme puts its own style back, on load and on every light or dark switch.
		const watch = new MutationObserver(wear);
		watch.observe(html, { attributeFilter: ["data-style"] });
		wear();
		return () => {
			watch.disconnect();
			html.dataset.style = style ?? "solid";
			html.dataset.caStyle = caStyle ?? "solid";
		};
	});
`
		: "";
	return `<script lang="ts">
	import "@codeatlasdev/ui/styles/global.css";
${theme ? '\timport { defineTheme, themeCSS } from "@codeatlasdev/ui";\n' : ""}	import ${component} from "./${entry}";
${theme ? `\timport { theme } from "./${theme.replace(/\.ts$/, "")}";\n` : ""}
${pathname ? "\tlet { pathname }: { pathname: string } = $props();\n" : ""}${look}</script>

${theme ? `{@html \`<style>\${css}</style>\`}\n` : ""}<${component}${pathname ? " {pathname}" : ""} />
`;
}
