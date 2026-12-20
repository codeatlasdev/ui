import { PAGE_META_TAG } from "../../theme/page-theme-color.js";

/**
 * Inserts `markup` at the start of `<head>` (with or without attributes). Idempotent. When the head opens
 * with `<meta charset>`, the markup goes right after it: the charset must sit in the first 1024 bytes, and
 * the theme `<style>` is several KB (#926). A page's own theme-color meta (`<Seo themeColor>`) moves
 * ahead of `markup`, so the init script finds it first and gives it the scheme's value (#1838).
 */
export function headFirst(html: string, markup: string): string {
	if (!markup || html.includes(markup)) return html;
	const page = html.match(PAGE_META_TAG)?.[0] ?? "";
	return html
		.replace(page, "")
		.replace(
			/<head(?:\s[^>]*)?>(?:\s*<meta\s+charset=[^>]*>)?/i,
			(open) => `${open}${page}${markup}`
		);
}
