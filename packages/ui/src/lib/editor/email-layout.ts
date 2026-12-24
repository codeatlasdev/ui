// Columns and containers: tables a mail client lays out, around the blocks they hold.
import { type Block, MAX_DEPTH } from "../content/blocks.js";
import { blockHtml } from "./email-block.js";
import type { Ctx } from "./email-inline.js";
import { color, px } from "./email-style.js";

/** The blocks of one column or container; a saved design is untrusted, so nothing here assumes a shape. */
export function blocksHtml(blocks: unknown, c: Ctx, depth: number): string {
	if (!Array.isArray(blocks) || depth > MAX_DEPTH) return "";
	return blocks
		.map((b: Block) => {
			if (!b || typeof b !== "object") return "";
			if (b.type === "container") return container(b, c, depth);
			if (b.type === "columns") return columns(b, c, depth);
			return blockHtml(b, c);
		})
		.filter(Boolean)
		.join("\n");
}

function container(b: Block, c: Ctx, depth: number): string {
	const bg = color(b.backgroundColor, "");
	const pad = px(b.padding, 0, 64) ?? (bg ? 16 : 0);
	const inner = blocksHtml(
		b.blocks,
		{ ...c, canvas: bg || c.canvas, width: Math.max(1, c.width - 2 * pad) },
		depth + 1
	);
	return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:0 0 16px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td${bg ? ` bgcolor="${bg}"` : ""} style="${bg ? `background-color:${bg};` : ""}padding:${pad}px;">${inner}</td></tr></table></td></tr></table>`;
}

/**
 * Side by side at 600 px and stacked on a phone with no `<style>`: inline blocks with a `max-width`, and for
 * Outlook on Windows (which ignores it) a table of its own in conditional comments.
 */
function columns(b: Block, c: Ctx, depth: number): string {
	const cols = (Array.isArray(b.columns) ? b.columns : []).slice(0, 4) as ({
		blocks?: unknown;
	} | null)[];
	if (!cols.length) return "";
	const width = Math.floor(c.width / cols.length);
	const cells = cols.map(
		(col) =>
			`<div style="display:inline-block;width:100%;max-width:${width}px;vertical-align:top;font-size:16px;text-align:left;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:0 6px;">${blocksHtml(col?.blocks, { ...c, width: Math.max(1, width - 12) }, depth + 1)}</td></tr></table></div>`
	);
	const ghost = `<td width="${width}" valign="top">`;
	return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="font-size:0;">
<!--[if mso]><table role="presentation" width="${c.width}" cellpadding="0" cellspacing="0" border="0"><tr>${ghost}<![endif]-->
${cells.join(`\n<!--[if mso]></td>${ghost}<![endif]-->\n`)}
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>`;
}
