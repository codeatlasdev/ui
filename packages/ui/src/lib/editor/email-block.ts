// The HTML of one block that holds no other block.
import type { Block } from "../content/blocks.js";
import { readableOn } from "../utils/css-color.js";
import { safeEmailHtml } from "./email-html.js";
import { type Ctx, esc, lines, row, textAlign } from "./email-inline.js";
import { color, href, mix, px, str } from "./email-style.js";

export function blockHtml(b: Block, c: Ctx): string {
	const a = textAlign(b);
	switch (b.type) {
		case "heading": {
			const level = (["1", "2", "3"].includes(str(b.level)) ? str(b.level) : "2") as
				| "1"
				| "2"
				| "3";
			const size = { "1": 28, "2": 22, "3": 18 }[level];
			return row(
				b,
				`<h${level} style="margin:0;font-size:${size}px;line-height:1.25;font-weight:700;text-align:${a};color:${c.text};">${lines(str(b.text), c)}</h${level}>`
			);
		}
		case "text": {
			const paras = str(b.text)
				.split(/\n{2,}/)
				.filter((p) => p.trim());
			return row(
				b,
				paras
					.map(
						(p, i) =>
							`<p style="margin:0 0 ${i === paras.length - 1 ? 0 : 12}px 0;text-align:${a};">${lines(p, c)}</p>`
					)
					.join("\n")
			);
		}
		case "button": {
			const h = href(b.url);
			if (!h) return "";
			const bg = color(b.backgroundColor, c.accent);
			const fg = color(b.textColor, readableOn(bg));
			return row(
				b,
				`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${bg}" style="background-color:${bg};border-radius:6px;"><a href="${esc(h)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:16px;font-weight:700;color:${fg};text-decoration:none;border-radius:6px;">${lines(str(b.label), c)}</a></td></tr></table>`,
				a
			);
		}
		case "image": {
			const src = href(b.src);
			if (!src || src.startsWith("mailto:")) return "";
			const img = `<img src="${esc(src)}" alt="${esc(b.alt)}" width="${c.width}" style="display:block;border:0;outline:none;text-decoration:none;max-width:100%;height:auto;">`;
			const link = href(b.href);
			return row(
				b,
				link && !link.startsWith("mailto:")
					? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${img}</a>`
					: img,
				a
			);
		}
		case "divider":
			return row(
				b,
				`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="1" style="height:1px;font-size:0;line-height:0;border-top:1px solid ${mix(c.canvas, c.text, 0.2)};">&nbsp;</td></tr></table>`
			);
		case "spacer": {
			const h = px(b.height, 1, 400) ?? 24;
			return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="${h}" style="height:${h}px;font-size:0;line-height:0;">&nbsp;</td></tr></table>`;
		}
		case "html":
			return row(b, safeEmailHtml(str(b.html)));
		default:
			return "";
	}
}
