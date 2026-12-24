// How text is measured, wrapped and written into the PDF of `pdf.ts`.

export type Font = "F1" | "F2" | "F3";

// Helvetica advance widths of 32..126, per 1000 em.
const HELV = [
	278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
	556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
	611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
	667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
	222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

/** The advance of the code unit at `i`, per 1000 em; the second half of a pair that began at `from` or later is free. */
function advance(s: string, i: number, from: number): number {
	const c = s.charCodeAt(i);
	if (c >= 32 && c <= 126) return HELV[c - 32];
	const second =
		c >= 0xdc00 && c <= 0xdfff && i > from && (s.codePointAt(i - 1) as number) > 0xffff;
	return second ? 0 : 556;
}

const points = (units: number, font: Font, size: number) =>
	(units * size * (font === "F2" ? 1.06 : 1)) / 1000;

function widthOf(s: string, font: Font, size: number): number {
	if (font === "F3") return s.length * 0.6 * size;
	let units = 0;
	for (let i = 0; i < s.length; i++) units += advance(s, i, 0);
	return points(units, font, size);
}

/**
 * The pieces of a word wider than a line, found in one pass. A piece holds at least one character, so a
 * column narrower than a glyph still ends.
 */
function cut(word: string, font: Font, size: number, width: number): string[] {
	const pieces: string[] = [];
	let from = 0;
	let units = 0;
	for (let i = 0; i < word.length; i++) {
		units += advance(word, i, from);
		const wide =
			font === "F3" ? (i - from + 1) * 0.6 * size > width : points(units, font, size) > width;
		if (wide && i > from) {
			pieces.push(word.slice(from, i));
			from = i;
			units = advance(word, i, from);
		}
	}
	pieces.push(word.slice(from));
	return pieces;
}

/** Wraps `text` (it may hold `\n`) to `width` points; a word longer than a line is cut. */
export function wrap(text: string, font: Font, size: number, width: number): string[] {
	const lines: string[] = [];
	for (const raw of text.split("\n")) {
		let line = "";
		for (const word of raw.split(/ +/).filter(Boolean)) {
			let w = word;
			if (widthOf(w, font, size) > width) {
				const pieces = cut(w, font, size, width);
				w = pieces.pop() as string;
				if (pieces.length) {
					if (line) lines.push(line);
					for (const piece of pieces) lines.push(piece);
					line = "";
				}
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

/** `s` as the inside of a PDF string in WinAnsi. */
export function encode(s: string): string {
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
