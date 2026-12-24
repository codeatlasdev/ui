// The inline Markdown of an email field, and the row every block sits in.
import type { Block } from "../content/blocks.js";
import { type Inline, parseInline } from "../markdown/inline.js";
import { escapeHtml } from "../utils/html.js";
import { href, mix, px, str } from "./email-style.js";

export const esc = (s: unknown) => escapeHtml(String(s ?? ""));
export const FONTS = {
	sans: "Helvetica,Arial,sans-serif",
	serif: "Georgia,'Times New Roman',serif",
	mono: "'Courier New',Courier,monospace",
} as const;

export interface Ctx {
	text: string;
	accent: string;
	canvas: string;
	font: string;
	/** Px a block has inside the column it is in. */
	width: number;
}

function inline(nodes: Inline[], c: Ctx): string {
	return nodes
		.map((n) => {
			if (n.t === "text") return esc(n.v);
			if (n.t === "code")
				return `<code style="font-family:${FONTS.mono};background-color:${mix(c.canvas, c.text, 0.08)};padding:0 4px;">${esc(n.v)}</code>`;
			if (n.t === "br") return "<br>";
			if (n.t === "strong") return `<strong>${inline(n.c, c)}</strong>`;
			if (n.t === "em") return `<em>${inline(n.c, c)}</em>`;
			if (n.t === "link") {
				const h = href(n.href);
				return h
					? `<a href="${esc(h)}" target="_blank" rel="noopener noreferrer" style="color:${c.accent};text-decoration:underline;">${inline(n.c, c)}</a>`
					: inline(n.c, c);
			}
			return inline(n.c, c);
		})
		.join("");
}

/** A field with inline Markdown; each line is parsed on its own and a line break is a `<br>`. */
export const lines = (src: string, c: Ctx) =>
	src
		.split("\n")
		.map((l) => inline(parseInline(l), c))
		.join("<br>\n");
export const textAlign = (b: Block) =>
	["left", "center", "right"].includes(str(b.align)) ? str(b.align) : "left";

/** Every block sits in its own table row so clients that ignore margins still space them. */
export const row = (b: Block, inner: string, align = "left") => {
	const pad = px(b.padding, 0, 64);
	return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="${align}" style="padding:${pad === undefined ? "0 0 16px 0" : `${pad}px`};">${inner}</td></tr></table>`;
};
