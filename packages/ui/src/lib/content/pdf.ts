// ─── Blocks → PDF ──────────────────────────────────────────────────────────────────────────────────
// A small PDF writer for a block document: A4, the standard fonts (no file to embed), word wrap, page breaks,
// links. Text is laid out in reading order, the same order `blockText` gives, so the page and the PDF say the
// same words. Bullets, numbers, boxes and rules are marked as artifacts (decoration, not content). An image or a
// video is told by its alt text or title and its caption: the PDF holds no pictures.

import { content } from "../i18n/groups/content.js";
import { type Block, contentBlocks, inlineText } from "./blocks.js";

export interface PdfOptions {
	/** Language of the labels the PDF adds (a callout's name). `en` and `pt-BR` are built in. Default `en`. */
	locale?: string;
	/** Document title in the file's properties. */
	title?: string;
}

type Font = "F1" | "F2" | "F3";
const W = 595;
const H = 842;
const M = 56;
const COL = W - 2 * M;

// Helvetica advance widths of 32..126, per 1000 em.
const HELV = [
	278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
	556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
	611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
	667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
	222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const widthOf = (s: string, font: Font, size: number): number => {
	if (font === "F3") return s.length * 0.6 * size;
	let w = 0;
	for (const ch of s) {
		const c = ch.codePointAt(0) as number;
		w += c >= 32 && c <= 126 ? HELV[c - 32] : 556;
	}
	return (w * size * (font === "F2" ? 1.06 : 1)) / 1000;
};

// The few characters outside Latin-1 that WinAnsi has.
const WIN: Record<number, number> = {
	8364: 128,
	8230: 133,
	8216: 145,
	8217: 146,
	8220: 147,
	8221: 148,
	8226: 149,
	8211: 150,
	8212: 151,
};
function encode(s: string): string {
	let out = "";
	for (const ch of s) {
		const c = ch.codePointAt(0) as number;
		const b = WIN[c] ?? (c < 256 ? c : 63);
		if (b === 40 || b === 41 || b === 92) out += `\\${String.fromCharCode(b)}`;
		else if (b < 32) out += " ";
		else if (b < 127) out += String.fromCharCode(b);
		else out += `\\${b.toString(8).padStart(3, "0")}`;
	}
	return out;
}

/** Wraps `text` (it may hold `\n`) to `width` points; a word longer than a line is cut. */
function wrap(text: string, font: Font, size: number, width: number): string[] {
	const lines: string[] = [];
	for (const raw of text.split("\n")) {
		let line = "";
		for (const word of raw.split(/ +/).filter(Boolean)) {
			let w = word;
			while (widthOf(w, font, size) > width) {
				let cut = w.length - 1;
				while (cut > 1 && widthOf(w.slice(0, cut), font, size) > width) cut--;
				if (line) lines.push(line);
				lines.push(w.slice(0, cut));
				line = "";
				w = w.slice(cut);
			}
			const next = line ? `${line} ${w}` : w;
			if (line && widthOf(next, font, size) > width) {
				lines.push(line);
				line = w;
			} else line = next;
		}
		lines.push(line);
	}
	return lines;
}

interface Page {
	ops: string[];
	annots: string[];
}

const num = (n: number) => String(Math.round(n * 100) / 100);
const pdfUrl = (u: string) =>
	/^https?:\/\/[\x21-\x7e]+$/i.test(u) ? u.replace(/[()\\]/g, (c) => `\\${c}`) : undefined;

export function renderBlocksToPdf(
	blocks: readonly Block[],
	{ locale = "en", title = "" }: PdfOptions = {}
): Uint8Array {
	const calloutLabels = (content.builtin[locale] ?? content.en).callout as Record<string, string>;
	const pages: Page[] = [{ ops: [], annots: [] }];
	let y = H - M;
	const page = () => pages[pages.length - 1];
	const need = (h: number) => {
		if (y - h < M && y < H - M) {
			pages.push({ ops: [], annots: [] });
			y = H - M;
		}
	};
	const gap = (h: number) => {
		y -= h;
	};

	/** One line of text with its top at `y`; moves `y` down by `lead`. */
	const line = (s: string, font: Font, size: number, x: number, lead: number, color = "0 g") => {
		need(lead);
		page().ops.push(
			"BT",
			color,
			`/${font} ${size} Tf`,
			`${num(x)} ${num(y - size)} Td`,
			`(${encode(s)}) Tj`,
			"ET"
		);
		y -= lead;
	};
	const artifact = (...ops: string[]) => page().ops.push("/Artifact BMC", ...ops, "EMC");
	const link = (url: string, x: number, top: number, w: number, h: number) => {
		const u = pdfUrl(url);
		if (u)
			page().annots.push(
				`<< /Type /Annot /Subtype /Link /Rect [${num(x)} ${num(top - h)} ${num(x + w)} ${num(top)}] /Border [0 0 0] /A << /S /URI /URI (${u}) >> >>`
			);
	};
	const para = (
		s: string,
		font: Font,
		size: number,
		x = M,
		width = COL - (x - M),
		color = "0 g"
	) => {
		for (const l of wrap(s, font, size, width)) line(l, font, size, x, size * 1.4, color);
	};
	const marker = (s: string, x: number, size = 11) => {
		need(size * 1.4);
		artifact(
			"BT",
			"0 g",
			`/F1 ${size} Tf`,
			`${num(x)} ${num(y - size)} Td`,
			`(${encode(s)}) Tj`,
			"ET"
		);
	};

	const str = (v: unknown) => (typeof v === "string" ? v : "");
	const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
	const inline = (v: unknown) => inlineText(str(v)).trim();

	for (const b of blocks) {
		if (!(b.type in contentBlocks.schema)) continue;
		switch (b.type) {
			case "heading": {
				const big = str(b.level) !== "3";
				need(60);
				gap(big ? 14 : 10);
				para(inline(b.text), "F2", big ? 18 : 14);
				gap(4);
				break;
			}
			case "paragraph":
				para(inline(b.text), "F1", 11);
				gap(8);
				break;
			case "list":
				arr(b.items).forEach((it, i) => {
					marker(b.ordered ? `${i + 1}.` : "\x95", M + 4);
					para(inline(it), "F1", 11, M + 22);
				});
				gap(8);
				break;
			case "checklist":
				for (const it of arr(b.items) as { text?: unknown; done?: unknown }[]) {
					need(16);
					artifact(
						`${num(M + 4)} ${num(y - 11)} 9 9 re S`,
						...(it.done
							? [
									`${num(M + 6)} ${num(y - 7)} m ${num(M + 8)} ${num(y - 9.5)} l ${num(M + 12)} ${num(y - 3.5)} l S`,
								]
							: [])
					);
					para(inline(it.text), "F1", 11, M + 22);
				}
				gap(8);
				break;
			case "steps":
				arr(b.items).forEach((raw, i) => {
					const it = raw as { title?: unknown; body?: unknown };
					need(40);
					marker(`${i + 1}.`, M + 4, 12);
					para(inline(it.title), "F2", 12, M + 22);
					if (inline(it.body)) para(inline(it.body), "F1", 11, M + 22);
					gap(4);
				});
				gap(4);
				break;
			case "callout": {
				const top = y;
				const label = calloutLabels[str(b.tone)] ?? "";
				if (label) para(label, "F2", 11, M + 12);
				para(inline(b.text), "F1", 11, M + 12);
				artifact("0.6 G", "2 w", `${num(M + 3)} ${num(y + 2)} m ${num(M + 3)} ${num(top + 2)} l S`);
				gap(8);
				break;
			}
			case "code": {
				const code = str(b.code);
				const maxChars = Math.floor((COL - 12) / (0.6 * 9));
				for (const l of code.split("\n"))
					for (let i = 0; i === 0 || i < l.length; i += maxChars)
						line(l.slice(i, i + maxChars), "F3", 9, M + 6, 12);
				gap(8);
				break;
			}
			case "image":
				para(inline(b.alt), "F1", 11);
				if (inline(b.caption)) para(inline(b.caption), "F1", 9, M, COL, "0.35 g");
				gap(8);
				break;
			case "video": {
				const top = y;
				para(inline(b.title), "F2", 11);
				link(str(b.src), M, top, COL, top - y);
				if (inline(b.caption)) para(inline(b.caption), "F1", 9, M, COL, "0.35 g");
				gap(8);
				break;
			}
			case "table": {
				const header = arr(b.header).map(inline);
				const rows = arr(b.rows).map((r) => arr(r).map(inline));
				const cols = Math.max(header.length, ...rows.map((r) => r.length), 1);
				const cw = COL / cols;
				const row = (cells: string[], font: Font) => {
					const lines = Array.from({ length: cols }, (_, c) =>
						wrap(cells[c] ?? "", font, 10, cw - 8)
					);
					const h = Math.max(...lines.map((l) => l.length)) * 14 + 6;
					need(h);
					const top = y;
					artifact("0.7 G", `${num(M)} ${num(top - h)} ${num(COL)} ${num(h)} re S`);
					lines.forEach((ls, c) => {
						y = top - 3;
						for (const l of ls) line(l, font, 10, M + c * cw + 4, 14);
					});
					y = top - h;
				};
				row(header, "F2");
				for (const r of rows) row(r, "F1");
				gap(10);
				break;
			}
			case "faq":
				for (const raw of arr(b.items)) {
					const it = raw as { question?: unknown; answer?: unknown };
					need(40);
					para(inline(it.question), "F2", 11);
					para(inline(it.answer), "F1", 11, M + 12);
					gap(6);
				}
				gap(2);
				break;
			default: {
				// download-file, product-link
				const top = y;
				para(inline(b.label), "F2", 11, M, COL, "0.1 0.3 0.75 rg");
				link(str(b.url), M, top, COL, top - y);
				if (inline(b.description)) para(inline(b.description), "F1", 9, M, COL, "0.35 g");
				gap(8);
			}
		}
	}

	// Objects: 1 catalog, 2 pages, 3-5 fonts, 6 info, then each page, its content and its links.
	const objects: string[] = [];
	const fonts = ["Helvetica", "Helvetica-Bold", "Courier"].map(
		(f) => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`
	);
	const pageIds = pages.map((_, i) => 7 + i * 3);
	objects.push("<< /Type /Catalog /Pages 2 0 R >>");
	objects.push(
		`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`
	);
	objects.push(...fonts);
	objects.push(`<< /Title (${encode(title)}) /Producer (@codeatlasdev/ui) >>`);
	pages.forEach((p, i) => {
		const id = pageIds[i];
		const stream = `${p.ops.join("\n")}\n`;
		objects.push(
			`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${id + 1} 0 R /Annots ${id + 2} 0 R >>`,
			`<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
			// One object per page for its links: an array of inline dictionaries.
			`[${p.annots.join(" ")}]`
		);
	});

	let out = "%PDF-1.4\n";
	const offsets: number[] = [];
	objects.forEach((o, i) => {
		offsets.push(out.length);
		out += `${i + 1} 0 obj\n${o}\nendobj\n`;
	});
	const xref = out.length;
	out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
	out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
	const bytes = new Uint8Array(out.length);
	for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
	return bytes;
}
