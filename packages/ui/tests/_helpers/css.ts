import { readFileSync } from "node:fs";

/** happy-dom does not apply rules inside `@layer`: the injected sheet that holds `marker`, without its layers. */
export function unlayer(marker: string): HTMLStyleElement {
	const sheet = [...document.querySelectorAll("style")].find((s) =>
		s.textContent?.includes(marker)
	);
	const style = document.head.appendChild(document.createElement("style"));
	style.textContent = (sheet?.textContent ?? "").replace(
		/@layer[^;{]*;|@layer[^{]*\{|\}\s*(\/\*#[\s\S]*)?$/g,
		""
	);
	return style;
}

/** The same for a sheet a component imports as a file, which the test loader does not inject. */
export function fileSheet(url: URL): HTMLStyleElement {
	const style = document.head.appendChild(document.createElement("style"));
	style.textContent = readFileSync(url, "utf8")
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.replace(/@layer [\w., ]+;/, "")
		.replace(/@layer ca\.components \{([\s\S]*)\}/, "$1");
	return style;
}
