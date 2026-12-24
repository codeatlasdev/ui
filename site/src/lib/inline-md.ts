/**
 * Inline Markdown of the strings a docs component receives as props (#2801): prop types and descriptions, demo titles
 * and captions, rule texts. Code, links and bold only. Everything else, HTML included, comes out escaped.
 */
import { chipMark } from "./wrap-long-code.ts";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (c) => ENTITIES[c] as string);

// A code span, a link with a same-site, web or mail address, or bold. A link label and bold text may hold code.
const INLINE =
	/(`+)(.+?)\1|\[((?:`[^`]*`|[^\]`])+)\]\(((?:https?:\/\/|mailto:|\/|#)[^\s()]*)\)|\*\*((?:`[^`]*`|[^*`])+)\*\*/g;

export function inlineMd(text: string): string {
	let html = "";
	let at = 0;
	for (const m of text.matchAll(INLINE)) {
		html += escapeHtml(text.slice(at, m.index));
		const [all, , code, label, href, bold] = m;
		if (code !== undefined) html += `<code${chipMark(code)}>${escapeHtml(code)}</code>`;
		else if (label !== undefined)
			html += `<a href="${escapeHtml(href as string)}">${inlineMd(label)}</a>`;
		else html += `<strong>${inlineMd(bold as string)}</strong>`;
		at = m.index + all.length;
	}
	return html + escapeHtml(text.slice(at));
}

/** A type or a default value: all of it is code, unless it is a sentence that marks its own code. */
export const inlineValue = (value: string): string =>
	/`|\]\(/.test(value) ? inlineMd(value) : `<code${chipMark(value)}>${escapeHtml(value)}</code>`;
