// ─── @codeatlasdev/ui/qr: a QR Code encoder (ISO/IEC 18004), versions 1 to 40 ───────────────
//
// Text goes in, a square of dark and light modules comes out. No DOM, no dependency: numeric,
// alphanumeric and UTF-8 byte mode (picked from the text), error correction L/M/Q/H with
// Reed-Solomon over GF(256), the eight masks scored by the standard's four penalty rules.

export type QrEcc = "L" | "M" | "Q" | "H";

export interface QrOptions {
	/** Error correction: `L` 7%, `M` 15% (default), `Q` 25%, `H` 30% of the codewords can be lost. */
	ecc?: QrEcc;
	/** Smallest version to use, 1 to 40. Default 1: the smallest that fits. */
	minVersion?: number;
	/** Largest version allowed, 1 to 40. Default 40. */
	maxVersion?: number;
	/** Force one of the eight masks (0 to 7). Default: the one with the lowest penalty. */
	mask?: number;
}

export interface QrMatrix {
	version: number;
	ecc: QrEcc;
	mask: number;
	/** Modules per side: `17 + 4 * version`. */
	size: number;
	/** Row by row, `1` dark. */
	modules: Uint8Array;
	/** Is the module at column `x`, row `y` dark? Outside the square is light (the quiet zone). */
	get(x: number, y: number): boolean;
}

export class QrError extends Error {
	constructor(message: string) {
		super(`[ca-ui] ${message}`);
		this.name = "QrError";
	}
}

// ── Tables ───────────────────────────────────────────────────────────────────

const ECC_INDEX: Record<QrEcc, number> = { L: 0, M: 1, Q: 2, H: 3 };
const FORMAT_BITS: Record<QrEcc, number> = { L: 1, M: 0, Q: 3, H: 2 };

/** Error correction codewords per block, by level (L, M, Q, H) then version 1 to 40. */
const ECC_PER_BLOCK = [
	[
		7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30,
		26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
	],
	[
		10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28,
		28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
	],
	[
		13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30,
		30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
	],
	[
		17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30,
		30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
	],
];

/** Error correction blocks, same layout. */
const BLOCKS = [
	[
		1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15,
		16, 17, 18, 19, 19, 20, 21, 22, 24, 25,
	],
	[
		1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25,
		26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49,
	],
	[
		1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34,
		35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68,
	],
	[
		1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37,
		40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81,
	],
];

const ALNUM = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

/** Modules left for data and error correction once every function pattern is drawn. */
function rawModules(version: number): number {
	let n = (16 * version + 128) * version + 64;
	if (version >= 2) {
		const a = Math.floor(version / 7) + 2;
		n -= (25 * a - 10) * a - 55;
		if (version >= 7) n -= 36;
	}
	return n;
}

/** Data codewords (before error correction) a symbol of this version and level holds. */
export function dataCodewords(version: number, ecc: QrEcc): number {
	const l = ECC_INDEX[ecc];
	return (
		Math.floor(rawModules(version) / 8) - ECC_PER_BLOCK[l][version - 1] * BLOCKS[l][version - 1]
	);
}

// ── Reed-Solomon over GF(256), polynomial 0x11D ──────────────────────────────

function gfMul(a: number, b: number): number {
	let r = 0;
	for (let i = 7; i >= 0; i--) {
		r = (r << 1) ^ ((r >>> 7) * 0x11d);
		r ^= ((b >>> i) & 1) * a;
	}
	return r;
}

/** The `degree` check codewords of `data`: the remainder of its polynomial divided by (x-1)(x-2)(x-4)... */
export function rsRemainder(data: ArrayLike<number>, degree: number): number[] {
	const divisor = new Array<number>(degree).fill(0);
	divisor[degree - 1] = 1;
	let root = 1;
	for (let i = 0; i < degree; i++) {
		for (let j = 0; j < degree; j++) {
			divisor[j] = gfMul(divisor[j], root);
			if (j + 1 < degree) divisor[j] ^= divisor[j + 1];
		}
		root = gfMul(root, 2);
	}
	const rem = new Array<number>(degree).fill(0);
	for (let i = 0; i < data.length; i++) {
		const factor = data[i] ^ (rem.shift() as number);
		rem.push(0);
		for (let j = 0; j < degree; j++) rem[j] ^= gfMul(divisor[j], factor);
	}
	return rem;
}

// ── Data: segment, pad ───────────────────────────────────────────────────────

type Mode = "numeric" | "alphanumeric" | "byte";

const MODE_BITS: Record<Mode, number> = { numeric: 0b0001, alphanumeric: 0b0010, byte: 0b0100 };

function countBits(mode: Mode, version: number): number {
	const tier = version < 10 ? 0 : version < 27 ? 1 : 2;
	return { numeric: [10, 12, 14], alphanumeric: [9, 11, 13], byte: [8, 16, 16] }[mode][tier];
}

function pickMode(text: string): Mode {
	if (/^[0-9]*$/.test(text)) return "numeric";
	for (const ch of text) if (!ALNUM.includes(ch)) return "byte";
	return "alphanumeric";
}

class Bits {
	readonly bits: number[] = [];
	push(value: number, length: number): void {
		for (let i = length - 1; i >= 0; i--) this.bits.push((value >>> i) & 1);
	}
}

function segmentBits(text: string, mode: Mode, bytes: Uint8Array, version: number): Bits {
	const out = new Bits();
	out.push(MODE_BITS[mode], 4);
	const length = mode === "byte" ? bytes.length : text.length;
	out.push(length, countBits(mode, version));
	if (mode === "numeric") {
		for (let i = 0; i < text.length; i += 3) {
			const group = text.slice(i, i + 3);
			out.push(Number(group), group.length * 3 + 1);
		}
	} else if (mode === "alphanumeric") {
		for (let i = 0; i < text.length; i += 2) {
			if (i + 1 < text.length)
				out.push(ALNUM.indexOf(text[i]) * 45 + ALNUM.indexOf(text[i + 1]), 11);
			else out.push(ALNUM.indexOf(text[i]), 6);
		}
	} else for (const b of bytes) out.push(b, 8);
	return out;
}

/**
 * The data codewords of `text` (mode bits, count, payload, terminator and the 0xEC 0x11 padding) in the
 * smallest version that holds them. Exposed so the encoding can be checked against published examples.
 */
export function qrData(
	text: string,
	{ ecc = "M", minVersion = 1, maxVersion = 40 }: QrOptions = {}
): { version: number; data: number[] } {
	if (!(ECC_INDEX[ecc] >= 0)) throw new QrError(`ecc must be L, M, Q or H, got ${ecc}`);
	if (!(minVersion >= 1 && maxVersion <= 40 && minVersion <= maxVersion))
		throw new QrError(`versions must satisfy 1 <= minVersion <= maxVersion <= 40`);
	const bytes = new TextEncoder().encode(text);
	const mode = pickMode(text);
	for (let version = minVersion; version <= maxVersion; version++) {
		const capacity = dataCodewords(version, ecc) * 8;
		const bits = segmentBits(text, mode, bytes, version);
		if (bits.bits.length > capacity) continue;
		const out = bits.bits;
		for (let i = 0; i < 4 && out.length < capacity; i++) out.push(0);
		while (out.length % 8) out.push(0);
		const data: number[] = [];
		for (let i = 0; i < out.length; i += 8) {
			let b = 0;
			for (let j = 0; j < 8; j++) b = (b << 1) | out[i + j];
			data.push(b);
		}
		for (let pad = 0xec; data.length < capacity / 8; pad ^= 0xec ^ 0x11) data.push(pad);
		return { version, data };
	}
	throw new QrError(
		`the text (${bytes.length} bytes) does not fit in a QR code of error correction ${ecc} up to version ${maxVersion}`
	);
}

/** Splits into blocks, adds the check codewords to each and interleaves them as the standard orders them. */
export function interleave(data: number[], version: number, ecc: QrEcc): number[] {
	const l = ECC_INDEX[ecc];
	const blocks = BLOCKS[l][version - 1];
	const eccLen = ECC_PER_BLOCK[l][version - 1];
	const raw = Math.floor(rawModules(version) / 8);
	const shortBlocks = blocks - (raw % blocks);
	const shortLen = Math.floor(raw / blocks);
	const parts: number[][] = [];
	for (let i = 0, k = 0; i < blocks; i++) {
		const dat = data.slice(k, k + shortLen - eccLen + (i < shortBlocks ? 0 : 1));
		k += dat.length;
		const check = rsRemainder(dat, eccLen);
		// A short block gets a placeholder so every block is one codeword longer than the data of a short one.
		if (i < shortBlocks) dat.push(0);
		parts.push(dat.concat(check));
	}
	const out: number[] = [];
	for (let i = 0; i < parts[0].length; i++)
		parts.forEach((block, j) => {
			if (i !== shortLen - eccLen || j >= shortBlocks) out.push(block[i]);
		});
	return out;
}

// ── Matrix ───────────────────────────────────────────────────────────────────

function alignmentPositions(version: number): number[] {
	if (version === 1) return [];
	const n = Math.floor(version / 7) + 2;
	const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (n * 2 - 2)) * 2;
	const out = [6];
	for (let pos = version * 4 + 10, i = 0; i < n - 1; i++, pos -= step) out.splice(1, 0, pos);
	return out;
}

const MASKS: ((x: number, y: number) => boolean)[] = [
	(x, y) => (x + y) % 2 === 0,
	(_x, y) => y % 2 === 0,
	(x) => x % 3 === 0,
	(x, y) => (x + y) % 3 === 0,
	(x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
	(x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
	(x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
	(x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function penalty(m: Uint8Array, size: number): number {
	let total = 0;
	let dark = 0;
	for (const v of m) dark += v;
	const line = (at: (i: number) => number): void => {
		let run = 1;
		for (let i = 1; i < size; i++) {
			if (at(i) === at(i - 1)) run++;
			else {
				if (run >= 5) total += 3 + run - 5;
				run = 1;
			}
		}
		if (run >= 5) total += 3 + run - 5;
		// 1:1:3:1:1 finder-like pattern with four light modules on one side.
		for (let i = 0; i + 11 <= size; i++) {
			const w = (k: number) => at(i + k);
			const core = w(0) && !w(1) && w(2) && w(3) && w(4) && !w(5) && w(6);
			if (core && !w(7) && !w(8) && !w(9) && !w(10)) total += 40;
			if (
				!w(0) &&
				!w(1) &&
				!w(2) &&
				!w(3) &&
				w(4) &&
				!w(5) &&
				w(6) &&
				w(7) &&
				w(8) &&
				!w(9) &&
				w(10)
			)
				total += 40;
		}
	};
	for (let y = 0; y < size; y++) line((i) => m[y * size + i]);
	for (let x = 0; x < size; x++) line((i) => m[i * size + x]);
	for (let y = 0; y + 1 < size; y++)
		for (let x = 0; x + 1 < size; x++) {
			const c = m[y * size + x];
			if (
				c === m[y * size + x + 1] &&
				c === m[(y + 1) * size + x] &&
				c === m[(y + 1) * size + x + 1]
			)
				total += 3;
		}
	const cells = size * size;
	total += (Math.ceil(Math.abs(dark * 20 - cells * 10) / cells) - 1) * 10;
	return total;
}

/** The 15 format bits (level and mask, BCH-protected) and the 18 version bits, as the standard defines them. */
export function formatBits(ecc: QrEcc, mask: number): number {
	const data = (FORMAT_BITS[ecc] << 3) | mask;
	let rem = data;
	for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
	return ((data << 10) | rem) ^ 0x5412;
}

export function versionBits(version: number): number {
	let rem = version;
	for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
	return (version << 12) | rem;
}

/** Builds the symbol: function patterns, the codewords in the zigzag, the best mask, the format bits. */
function build(version: number, ecc: QrEcc, codewords: number[], forced?: number): QrMatrix {
	const size = 17 + 4 * version;
	const modules = new Uint8Array(size * size);
	const fixed = new Uint8Array(size * size);
	const set = (x: number, y: number, dark: boolean): void => {
		if (x < 0 || y < 0 || x >= size || y >= size) return;
		modules[y * size + x] = dark ? 1 : 0;
		fixed[y * size + x] = 1;
	};

	for (let i = 0; i < size; i++) {
		set(6, i, i % 2 === 0);
		set(i, 6, i % 2 === 0);
	}
	for (const [cx, cy] of [
		[3, 3],
		[size - 4, 3],
		[3, size - 4],
	])
		for (let dy = -4; dy <= 4; dy++)
			for (let dx = -4; dx <= 4; dx++) {
				const d = Math.max(Math.abs(dx), Math.abs(dy));
				set(cx + dx, cy + dy, d !== 2 && d !== 4);
			}
	const pos = alignmentPositions(version);
	for (const [i, cx] of pos.entries()) {
		for (const [j, cy] of pos.entries()) {
			// The three corners where a finder pattern already is.
			if (
				(i === 0 && j === 0) ||
				(i === 0 && j === pos.length - 1) ||
				(i === pos.length - 1 && j === 0)
			)
				continue;
			for (let dy = -2; dy <= 2; dy++)
				for (let dx = -2; dx <= 2; dx++)
					set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
		}
	}

	const drawFormat = (mask: number): void => {
		const bits = formatBits(ecc, mask);
		const bit = (i: number) => ((bits >>> i) & 1) !== 0;
		for (let i = 0; i <= 5; i++) set(8, i, bit(i));
		set(8, 7, bit(6));
		set(8, 8, bit(7));
		set(7, 8, bit(8));
		for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
		for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
		for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
		set(8, size - 8, true);
	};
	drawFormat(0);
	if (version >= 7) {
		const bits = versionBits(version);
		for (let i = 0; i < 18; i++) {
			const dark = ((bits >>> i) & 1) !== 0;
			const a = size - 11 + (i % 3);
			const b = Math.floor(i / 3);
			set(a, b, dark);
			set(b, a, dark);
		}
	}

	// Codewords snake up and down two columns at a time, skipping the vertical timing column.
	let k = 0;
	for (let right = size - 1; right >= 1; right -= 2) {
		if (right === 6) right = 5;
		for (let vert = 0; vert < size; vert++)
			for (let j = 0; j < 2; j++) {
				const x = right - j;
				const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
				if (fixed[y * size + x] || k >= codewords.length * 8) continue;
				modules[y * size + x] = (codewords[k >>> 3] >>> (7 - (k & 7))) & 1;
				k++;
			}
	}

	const applyMask = (mask: number): void => {
		for (let y = 0; y < size; y++)
			for (let x = 0; x < size; x++)
				if (!fixed[y * size + x] && MASKS[mask](x, y)) modules[y * size + x] ^= 1;
	};
	let mask = forced ?? 0;
	if (forced === undefined) {
		let best = Number.POSITIVE_INFINITY;
		for (let m = 0; m < 8; m++) {
			applyMask(m);
			drawFormat(m);
			const p = penalty(modules, size);
			if (p < best) {
				best = p;
				mask = m;
			}
			applyMask(m);
		}
	}
	applyMask(mask);
	drawFormat(mask);
	return {
		version,
		ecc,
		mask,
		size,
		modules,
		get: (x, y) => x >= 0 && y >= 0 && x < size && y < size && modules[y * size + x] === 1,
	};
}

/**
 * Encodes `text` as a QR Code. Throws a `QrError` when it does not fit in version 40 (2953 bytes at
 * level L, 1273 at H) or in `maxVersion`.
 */
export function encodeQr(text: string, options: QrOptions = {}): QrMatrix {
	const { ecc = "M", mask } = options;
	if (mask !== undefined && !(Number.isInteger(mask) && mask >= 0 && mask <= 7))
		throw new QrError(`mask must be an integer from 0 to 7, got ${mask}`);
	const { version, data } = qrData(text, options);
	return build(version, ecc, interleave(data, version, ecc), mask);
}

// ── Output ───────────────────────────────────────────────────────────────────

/**
 * An SVG path (`d`) of the dark modules, one rectangle per horizontal run, in module units: `margin`
 * light modules all round (the quiet zone; the standard asks for 4, small prints get by with 1).
 */
export function qrPath(matrix: QrMatrix, margin = 4): string {
	const { size } = matrix;
	let d = "";
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			if (!matrix.get(x, y)) continue;
			let run = 1;
			while (matrix.get(x + run, y)) run++;
			d += `M${x + margin} ${y + margin}h${run}v1h-${run}z`;
			x += run;
		}
	}
	return d;
}

/** A standalone SVG string: dark modules on a light tile with the quiet zone, ready to embed or save. */
export function qrSvg(
	text: string,
	{
		margin = 4,
		dark = "#000",
		light = "#fff",
		...options
	}: QrOptions & { margin?: number; dark?: string; light?: string } = {}
): string {
	const m = encodeQr(text, options);
	const side = m.size + 2 * margin;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges"><rect width="${side}" height="${side}" fill="${light}"/><path d="${qrPath(m, margin)}" fill="${dark}"/></svg>`;
}

/**
 * Draws the symbol on a canvas context, `px` pixels square with a `margin` of light modules, on a light
 * tile. The scale is an integer number of pixels per module (the rest is the tile's border), so scanners
 * never meet a blurred edge. Returns the pixels each module got.
 */
export function drawQr(
	ctx: {
		fillStyle: unknown;
		fillRect(x: number, y: number, w: number, h: number): void;
	},
	matrix: QrMatrix,
	px: number,
	margin = 4
): number {
	const total = matrix.size + 2 * margin;
	const scale = Math.max(1, Math.floor(px / total));
	const offset = Math.floor((px - total * scale) / 2);
	ctx.fillStyle = "#fff";
	ctx.fillRect(0, 0, px, px);
	ctx.fillStyle = "#000";
	for (let y = 0; y < matrix.size; y++)
		for (let x = 0; x < matrix.size; x++)
			if (matrix.get(x, y))
				ctx.fillRect(offset + (x + margin) * scale, offset + (y + margin) * scale, scale, scale);
	return scale;
}

/** A PNG data URL of the symbol (browser only): `qrDataUrl("https://example.com", { px: 320, margin: 1 })`. */
export function qrDataUrl(
	text: string,
	{ px = 320, margin = 4, ...options }: QrOptions & { px?: number; margin?: number } = {}
): string {
	if (typeof document === "undefined") throw new QrError("qrDataUrl needs a browser (a canvas)");
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = px;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new QrError("the browser gave no 2d canvas context");
	drawQr(ctx, encodeQr(text, options), px, margin);
	return canvas.toDataURL("image/png");
}
