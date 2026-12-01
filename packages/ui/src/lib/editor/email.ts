// ─── Email by blocks: the JSON, and the HTML an email client opens ──────────────────────────────────
// The design is a JSON of blocks (`defineBlocks`, the same model as the content editor) plus a few settings.
// `renderEmailHtml` writes what mail clients agree on: a table layout 600 px wide, every style inline (no
// `<style>`, no class, no external file, nothing a client strips), text escaped, a link only when it is
// absolute http(s) or `mailto:`, a colour only when it is `#rrggbb`. A field can never add markup or run script.
import { type Block, defineBlocks } from "../content/blocks.js";
import { type Inline, parseInline } from "../markdown/parse.js";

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

/** The email block types. An image needs its alt text and an absolute address, a button an absolute link. */
export const emailBlocks = defineBlocks({
	heading: {
		fields: {
			level: { kind: "enum", options: ["1", "2", "3"] },
			align,
			text: { kind: "short", required: true },
		},
	},
	text: { fields: { align, text: { kind: "text", required: true } } },
	button: {
		fields: {
			align,
			label: { kind: "short", required: true },
			url: { kind: "url", required: true, absolute: true },
		},
	},
	image: {
		fields: {
			align,
			src: { kind: "url", required: true, absolute: true },
			alt: { kind: "plain", required: true },
			href: { kind: "url", absolute: true },
		},
	},
	divider: { fields: {} },
	spacer: { fields: { height: { kind: "enum", options: ["24", "8", "16", "32", "48"] } } },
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

// ── Colour ──────────────────────────────────────────────────────────────────────────────────────────
const HEX = /^#[0-9a-f]{6}$/i;
const color = (v: unknown, fallback: string) =>
	typeof v === "string" && HEX.test(v) ? v.toLowerCase() : fallback;
const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const lin = (c: number) =>
	c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4;
const luminance = (hex: string) => {
	const [r, g, b] = channels(hex).map(lin);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** `#000000` or `#ffffff`, whichever reads better on `hex`. */
export function readableOn(hex: string): string {
	const l = luminance(hex);
	return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? "#000000" : "#ffffff";
}
const mix = (a: string, b: string, t: number) =>
	`#${channels(a)
		.map((c, i) =>
			Math.round(c + (channels(b)[i] - c) * t)
				.toString(16)
				.padStart(2, "0")
		)
		.join("")}`;

// ── HTML ────────────────────────────────────────────────────────────────────────────────────────────
const esc = (s: unknown) =>
	String(s ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
const str = (v: unknown) => (typeof v === "string" ? v : "");
/** An absolute http(s) or `mailto:` address, else nothing: a client has no page to resolve a relative one against. */
function href(v: unknown): string | undefined {
	const s = str(v).trim();
	try {
		const p = new URL(s).protocol;
		return p === "http:" || p === "https:" || p === "mailto:" ? s : undefined;
	} catch {
		return undefined;
	}
}

const FONTS = {
	sans: "Helvetica,Arial,sans-serif",
	serif: "Georgia,'Times New Roman',serif",
	mono: "'Courier New',Courier,monospace",
} as const;

interface Ctx {
	text: string;
	accent: string;
	canvas: string;
	font: string;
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
const lines = (src: string, c: Ctx) =>
	src
		.split("\n")
		.map((l) => inline(parseInline(l), c))
		.join("<br>\n");
const textAlign = (b: Block) =>
	["left", "center", "right"].includes(str(b.align)) ? str(b.align) : "left";

/** Every block sits in its own table row so clients that ignore margins still space them. */
const row = (inner: string, align = "left", pad = 16) =>
	`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="${align}" style="padding:0 0 ${pad}px 0;">${inner}</td></tr></table>`;

function blockHtml(b: Block, c: Ctx): string {
	const a = textAlign(b);
	switch (b.type) {
		case "heading": {
			const level = (["1", "2", "3"].includes(str(b.level)) ? str(b.level) : "2") as
				| "1"
				| "2"
				| "3";
			const size = { "1": 28, "2": 22, "3": 18 }[level];
			return row(
				`<h${level} style="margin:0;font-size:${size}px;line-height:1.25;font-weight:700;text-align:${a};color:${c.text};">${lines(str(b.text), c)}</h${level}>`
			);
		}
		case "text": {
			const paras = str(b.text)
				.split(/\n{2,}/)
				.filter((p) => p.trim());
			return row(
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
			const fg = readableOn(c.accent);
			return row(
				`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${c.accent}" style="background-color:${c.accent};border-radius:6px;"><a href="${esc(h)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:16px;font-weight:700;color:${fg};text-decoration:none;border-radius:6px;">${lines(str(b.label), c)}</a></td></tr></table>`,
				a
			);
		}
		case "image": {
			const src = href(b.src);
			if (!src || src.startsWith("mailto:")) return "";
			const img = `<img src="${esc(src)}" alt="${esc(b.alt)}" width="552" style="display:block;border:0;outline:none;text-decoration:none;max-width:100%;height:auto;">`;
			const link = href(b.href);
			return row(
				link && !link.startsWith("mailto:")
					? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${img}</a>`
					: img,
				a
			);
		}
		case "divider":
			return row(
				`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="1" style="height:1px;font-size:0;line-height:0;border-top:1px solid ${mix(c.canvas, c.text, 0.2)};">&nbsp;</td></tr></table>`
			);
		case "spacer": {
			const h = ["8", "16", "24", "32", "48"].includes(str(b.height)) ? str(b.height) : "24";
			return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="${h}" style="height:${h}px;font-size:0;line-height:0;">&nbsp;</td></tr></table>`;
		}
		default:
			return "";
	}
}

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
		font: FONTS[s.font] ?? FONTS.sans,
	};
	const bg = color(s.backgroundColor, DEFAULTS.backgroundColor);
	const body = design.blocks
		.map((b) => blockHtml(b, c))
		.filter(Boolean)
		.join("\n");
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
