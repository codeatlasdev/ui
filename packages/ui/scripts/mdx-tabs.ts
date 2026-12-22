// `<CodeGroup tabs={[…]} />` and `<LinkCard … />` of an MDX page as markdown: they hold commands and links, not layout (#2310).

/** `"text"` or `` `text` `` as written in the source, to its value. */
const literal = (raw: string): string =>
	raw.startsWith('"') ? JSON.parse(raw) : raw.slice(1, -1).replace(/\\([`$\\])/g, "$1");

const TAB =
	/\{\s*label:\s*("(?:[^"\\]|\\.)*")(?:,\s*lang:\s*("[^"]*"))?,\s*code:\s*("(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)/g;

/** The tabs of one `<CodeGroup>`: one-line commands side by side, longer code as a labelled fence each. */
function codeGroupMarkdown(block: string): string {
	const tabs = [...block.matchAll(TAB)].map(([, label, lang, code]) => ({
		label: literal(label),
		lang: lang ? literal(lang) : "sh",
		code: literal(code).trim(),
	}));
	if (tabs.length !== block.split(/\blabel:\s*"/).length - 1)
		throw new Error(`a <CodeGroup> tab is not { label, lang?, code }:\n${block.slice(0, 200)}`);
	if (tabs.every((t) => t.lang === "sh" && !t.code.includes("\n")))
		return tabs.map((t) => `\`${t.code}\``).join(" or ");
	return tabs.map((t) => `**${t.label}**\n\n\`\`\`${t.lang}\n${t.code}\n\`\`\``).join("\n\n");
}

/** `<LinkCard title href description />` as a list item. */
function linkCardMarkdown(tag: string): string {
	const attr = (name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
	const about = attr("description");
	return `- [${attr("title")}](${attr("href")})${about ? `: ${about}` : ""}`;
}

/** The page with both written as markdown; a code fence that shows one of them is left as it is. */
export function expandCards(mdx: string): string {
	const out: string[] = [];
	let fenced = false;
	let tabs: string[] | null = null;
	for (const line of mdx.split("\n")) {
		if (!tabs && /^\s*```/.test(line)) fenced = !fenced;
		if (fenced) out.push(line);
		else if (tabs || /^\s*<CodeGroup\b/.test(line)) {
			tabs = [...(tabs ?? []), line];
			if (!/\]\}\s*\/>\s*$/.test(line)) continue;
			out.push(codeGroupMarkdown(tabs.join("\n")));
			tabs = null;
		} else out.push(/^\s*<LinkCard\b/.test(line) ? linkCardMarkdown(line) : line);
	}
	return out.join("\n");
}
