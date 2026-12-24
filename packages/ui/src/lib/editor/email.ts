// ─── Email by blocks: the JSON, and the HTML an email client opens ──────────────────────────────────
// The design is a JSON of blocks (`defineBlocks`, the same model as the content editor) plus a few settings.
// `renderEmailHtml` writes what mail clients agree on: a table layout 600 px wide, every style inline (no
// `<style>`, no class, no external file, nothing a client strips), text escaped, a link only when it is
// absolute http(s) or `mailto:`, a colour only when it is `#rrggbb`. A field can never add markup or run script.

import { type Block, defineBlocks } from "../content/blocks.js";
import { esc, FONTS, type Ctx } from "./email-inline.js";
import { blocksHtml } from "./email-layout.js";
import { color, str } from "./email-style.js";

export interface EmailSettings {
	/** The `<title>`; mail apps show their own subject line. */
	subject: string;
	/** Hidden text some clients show beside the subject. */
	preheader: string;
	/** Behind the 600 px column. */
	backgroundColor: string;
	/** The column. */
	canvasColor: string;
	textColor: string;
	/** Buttons and links. */
	accentColor: string;
	font: "sans" | "serif" | "mono";
}

export interface EmailDesign {
	settings: EmailSettings;
	blocks: Block[];
}

const align = { kind: "enum", options: ["left", "center", "right"] } as const;
/** Pixels around the block; empty keeps 16 below it. */
const padding = { kind: "number", min: 0, max: 64 } as const;
const paint = { kind: "color", optional: true } as const;

/** What a column or a container holds: no layout inside a layout. */
const children = {
	kind: "blocks",
	types: ["heading", "text", "button", "image", "divider", "spacer", "html"],
} as const;

/** The email block types. An image needs its alt text and an absolute address, a button an absolute link. */
export const emailBlocks = defineBlocks({
	heading: {
		fields: {
			level: { kind: "enum", options: ["1", "2", "3"] },
			align,
			text: { kind: "short", required: true },
			padding,
		},
	},
	text: { fields: { align, text: { kind: "text", required: true }, padding } },
	button: {
		fields: {
			align,
			label: { kind: "short", required: true },
			url: { kind: "url", required: true, absolute: true },
			backgroundColor: paint,
			textColor: paint,
			padding,
		},
	},
	image: {
		fields: {
			align,
			src: { kind: "url", required: true, absolute: true },
			alt: { kind: "plain", required: true },
			href: { kind: "url", absolute: true },
			padding,
		},
	},
	divider: { fields: { padding } },
	spacer: { fields: { height: { kind: "number", min: 1, max: 400, default: 24 } } },
	columns: {
		fields: {
			columns: { kind: "list", min: 1, max: 4, start: 2, item: { blocks: children } },
		},
	},
	container: { fields: { backgroundColor: paint, padding, blocks: children } },
	/** Markup of your own, rewritten from an allowlist when the email is made (`email-html.ts`). */
	html: { fields: { html: { kind: "code", required: true } } },
});

const DEFAULTS: EmailSettings = {
	subject: "",
	preheader: "",
	backgroundColor: "#f1f5f9",
	canvasColor: "#ffffff",
	textColor: "#1e293b",
	accentColor: "#0f766e",
	font: "sans",
};

export function defaultEmailDesign(): EmailDesign {
	return {
		settings: { ...DEFAULTS },
		blocks: [
			{ ...emailBlocks.create("heading"), text: "" } as Block,
			emailBlocks.create("text") as Block,
			emailBlocks.create("button") as Block,
		],
	};
}

/** JSON text (or an already parsed object) → design. Missing settings take defaults; everything else is kept as it is. */
export function parseEmailDesign(input: unknown): EmailDesign {
	const raw = typeof input === "string" ? (JSON.parse(input) as unknown) : input;
	const o = raw as { settings?: Partial<EmailSettings>; blocks?: unknown } | null;
	if (!o || typeof o !== "object" || !Array.isArray(o.blocks))
		throw new Error("[ca-ui] parseEmailDesign: expected { settings, blocks: [] }");
	for (const b of o.blocks) {
		if (!b || typeof b !== "object" || typeof b.id !== "string" || typeof b.type !== "string")
			throw new Error("[ca-ui] parseEmailDesign: every block needs a string id and type");
	}
	return { settings: { ...DEFAULTS, ...o.settings }, blocks: o.blocks as Block[] };
}

export const serializeEmailDesign = (d: EmailDesign): string => JSON.stringify(d);

// ── HTML ────────────────────────────────────────────────────────────────────────────────────────────
/** The email as a complete HTML document: table layout, every style inline. */
export function renderEmailHtml(
	design: EmailDesign,
	{ lang = "en" }: { lang?: string } = {}
): string {
	const s = design.settings;
	const c: Ctx = {
		text: color(s.textColor, DEFAULTS.textColor),
		accent: color(s.accentColor, DEFAULTS.accentColor),
		canvas: color(s.canvasColor, DEFAULTS.canvasColor),
		font: Object.hasOwn(FONTS, s.font) ? FONTS[s.font] : FONTS.sans,
		width: 552,
	};
	const bg = color(s.backgroundColor, DEFAULTS.backgroundColor);
	const body = blocksHtml(design.blocks, c, 0);
	const pre = str(s.preheader).trim();
	return [
		"<!DOCTYPE html>",
		`<html lang="${esc(lang)}" xmlns="http://www.w3.org/1999/xhtml">`,
		`<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(s.subject)}</title></head>`,
		`<body style="margin:0;padding:0;background-color:${bg};">`,
		pre
			? `<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:${bg};">${esc(pre)}</div>`
			: "",
		`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${bg}" style="background-color:${bg};"><tr><td align="center" style="padding:24px 12px;">`,
		`<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="${c.canvas}" style="width:100%;max-width:600px;background-color:${c.canvas};"><tr><td style="padding:24px;font-family:${c.font};font-size:16px;line-height:1.5;color:${c.text};">`,
		body,
		"</td></tr></table>",
		"</td></tr></table>",
		"</body>",
		"</html>",
	]
		.filter(Boolean)
		.join("\n");
}
