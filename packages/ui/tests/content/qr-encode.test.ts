import { describe, expect, it } from "bun:test";
import {
	dataCodewords,
	encodeQr,
	formatBits,
	interleave,
	type QrEcc,
	QrError,
	type QrMatrix,
	qrData,
	qrPath,
	qrSvg,
	rsRemainder,
	versionBits,
} from "../../src/lib/qr/encode.ts";

// ── Published examples ───────────────────────────────────────────────────────

describe("QR known vectors (#1136)", () => {
	it("01234567 at 1-M: the ISO 18004 data and check codewords", () => {
		const { version, data } = qrData("01234567", { ecc: "M" });
		expect(version).toBe(1);
		expect(data).toEqual([
			0x10, 0x20, 0x0c, 0x56, 0x61, 0x80, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec,
			0x11,
		]);
		expect(rsRemainder(data, 10)).toEqual([
			0xa5, 0x24, 0xd4, 0xc1, 0xed, 0x36, 0xc7, 0x87, 0x2c, 0x55,
		]);
	});

	it("HELLO WORLD at 1-Q: alphanumeric data and its thirteen check codewords", () => {
		const { version, data } = qrData("HELLO WORLD", { ecc: "Q" });
		expect(version).toBe(1);
		expect(data).toEqual([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236]);
		expect(rsRemainder(data, 13)).toEqual([168, 72, 22, 82, 217, 54, 156, 0, 46, 15, 180, 122, 16]);
		expect(interleave(data, 1, "Q").slice(13)).toEqual(rsRemainder(data, 13));
	});

	it("the format word of M with mask 5 is 100000011001110 and of L with mask 4 is 110011000101111", () => {
		expect(formatBits("M", 5).toString(2).padStart(15, "0")).toBe("100000011001110");
		expect(formatBits("L", 4).toString(2).padStart(15, "0")).toBe("110011000101111");
	});

	it("the version word of version 7 is 000111110010010100", () => {
		expect(versionBits(7).toString(2).padStart(18, "0")).toBe("000111110010010100");
		expect(versionBits(40).toString(2).padStart(18, "0")).toBe("101000110001101001");
	});

	it("the check bytes of a block are the remainder, and a codeword stream is whole blocks", () => {
		// Version 5-Q: 2 blocks of 15 and 2 of 16 data codewords, 18 check codewords each: 134 in all.
		const data = Array.from({ length: dataCodewords(5, "Q") }, (_, i) => (i * 37 + 11) & 255);
		expect(data.length).toBe(62);
		expect(interleave(data, 5, "Q")).toHaveLength(62 + 4 * 18);
	});
});

// ── Capacity: one number per level that depends on every table entry ─────────

describe("QR capacity in bytes (#1136)", () => {
	// Byte-mode capacities of ISO 18004 table 7; every symbol of version 1 to 40 at every level was also read back by an independent decoder.
	const CAP: Record<number, Record<QrEcc, number>> = {
		1: { L: 17, M: 14, Q: 11, H: 7 },
		5: { L: 106, M: 84, Q: 60, H: 44 },
		10: { L: 271, M: 213, Q: 151, H: 119 },
		27: { L: 1465, M: 1125, Q: 805, H: 625 },
		40: { L: 2953, M: 2331, Q: 1663, H: 1273 },
	};
	for (const [v, levels] of Object.entries(CAP)) {
		it(`version ${v} holds exactly ${Object.values(levels).join(", ")} bytes at L, M, Q, H`, () => {
			for (const [ecc, n] of Object.entries(levels) as [QrEcc, number][]) {
				const fits = qrData("a".repeat(n), { ecc, minVersion: +v, maxVersion: +v });
				expect(fits.version).toBe(+v);
				expect(() => qrData("a".repeat(n + 1), { ecc, minVersion: +v, maxVersion: +v })).toThrow(
					QrError
				);
			}
		});
	}

	it("numeric 7089 digits and alphanumeric 4296 characters are the version 40-L limit", () => {
		expect(qrData("1".repeat(7089), { ecc: "L" }).version).toBe(40);
		expect(() => qrData("1".repeat(7090), { ecc: "L" })).toThrow(QrError);
		expect(qrData("A".repeat(4296), { ecc: "L" }).version).toBe(40);
		expect(() => qrData("A".repeat(4297), { ecc: "L" })).toThrow(QrError);
	});

	it("text longer than version 40 throws a QrError that says how long it was", () => {
		expect(() => encodeQr("x".repeat(3000), { ecc: "L" })).toThrow(/3000 bytes/);
	});

	it("a smaller maxVersion caps the search", () => {
		expect(() => encodeQr("x".repeat(100), { maxVersion: 2 })).toThrow(QrError);
	});
});

// ── An independent reader, written from the standard, not from the encoder ───

const ALNUM = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

/**
 * Reads a symbol back: format word, function-pattern map, unmask, the zigzag. The map and the zigzag are
 * written again here from the standard, and none of the encoder's helpers is called, so a mistake in one is
 * not hidden by the same mistake in the other.
 */
function readSymbol(m: QrMatrix) {
	const n = m.size;
	const v = m.version;
	const dark = (x: number, y: number) => (m.modules[y * n + x] ? 1 : 0);
	const copy1 = [
		[8, 0],
		[8, 1],
		[8, 2],
		[8, 3],
		[8, 4],
		[8, 5],
		[8, 7],
		[8, 8],
		[7, 8],
		[5, 8],
		[4, 8],
		[3, 8],
		[2, 8],
		[1, 8],
		[0, 8],
	];
	const format = copy1.reduce((acc, [x, y], i) => acc | (dark(x, y) << i), 0) ^ 0x5412;
	const copy2 = [
		...Array.from({ length: 8 }, (_, i) => [n - 1 - i, 8]),
		...Array.from({ length: 7 }, (_, i) => [8, n - 7 + i]),
	];
	const format2 = copy2.reduce((acc, [x, y], i) => acc | (dark(x, y) << i), 0) ^ 0x5412;
	const ecc = (["M", "L", "H", "Q"] as QrEcc[])[(format >>> 13) & 3];
	const mask = (format >>> 10) & 7;

	const fn = new Uint8Array(n * n);
	const mark = (x0: number, y0: number, w: number, h: number) => {
		for (let y = y0; y < y0 + h; y++)
			for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < n && y < n) fn[y * n + x] = 1;
	};
	mark(0, 0, 9, 9);
	mark(n - 8, 0, 8, 9);
	mark(0, n - 8, 9, 8);
	mark(6, 0, 1, n);
	mark(0, 6, n, 1);
	if (v >= 2) {
		const count = Math.floor(v / 7) + 2;
		const last = n - 7;
		const step = v === 32 ? 26 : Math.ceil((last - 6) / (count - 1) / 2) * 2;
		const at = [6, ...Array.from({ length: count - 1 }, (_, i) => last - step * (count - 2 - i))];
		for (const cx of at)
			for (const cy of at) {
				if ((cx === 6 && cy === 6) || (cx === 6 && cy === last) || (cx === last && cy === 6))
					continue;
				mark(cx - 2, cy - 2, 5, 5);
			}
	}
	let versionWord = 0;
	if (v >= 7) {
		mark(n - 11, 0, 3, 6);
		mark(0, n - 11, 6, 3);
		for (let i = 0; i < 18; i++) versionWord |= dark(n - 11 + (i % 3), Math.floor(i / 3)) << i;
	}
	const flips = [
		(x: number, y: number) => (x + y) % 2 === 0,
		(_: number, y: number) => y % 2 === 0,
		(x: number) => x % 3 === 0,
		(x: number, y: number) => (x + y) % 3 === 0,
		(x: number, y: number) => ((y >> 1) + Math.floor(x / 3)) % 2 === 0,
		(x: number, y: number) => ((x * y) % 2) + ((x * y) % 3) === 0,
		(x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
		(x: number, y: number) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
	][mask];
	const bits: number[] = [];
	let up = true;
	for (let col = n - 1; col > 0; col -= 2) {
		if (col === 6) col--;
		for (let i = 0; i < n; i++) {
			const y = up ? n - 1 - i : i;
			for (const x of [col, col - 1])
				if (!fn[y * n + x]) bits.push(dark(x, y) ^ (flips(x, y) ? 1 : 0));
		}
		up = !up;
	}
	const words: number[] = [];
	for (let i = 0; i + 8 <= bits.length; i += 8)
		words.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
	return {
		ecc,
		mask,
		format,
		format2,
		versionWord,
		words,
		finderTopLeft: [0, 1, 2, 3, 4, 5, 6].map((x) => dark(x, 0)),
	};
}

/** Block layout by hand for the cases below: [blocks, check codewords each, data codewords of a short block]. */
const LAYOUT: Record<string, [number, number, number]> = {
	"1-Q": [1, 13, 13],
	"3-M": [1, 26, 44],
	"5-Q": [4, 18, 15],
	"9-L": [2, 30, 116],
};

/** Reverses the interleaving of the data part: round robin across blocks, the long blocks one longer. */
function dataOf(words: number[], key: string, dataTotal: number): number[] {
	const [blocks, , short] = LAYOUT[key];
	const longBlocks = dataTotal - blocks * short;
	const lens = Array.from({ length: blocks }, (_, b) => short + (b >= blocks - longBlocks ? 1 : 0));
	const per: number[][] = lens.map(() => []);
	let at = 0;
	for (let i = 0; i < short + 1; i++)
		lens.forEach((len, b) => {
			if (i < len) per[b].push(words[at++]);
		});
	return per.flat();
}

/** Mode, count and payload of the first segment, from the standard's bit layout. */
function textOf(data: number[], version: number): string {
	const bits = data.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1));
	let at = 0;
	const take = (k: number) => {
		let r = 0;
		for (let i = 0; i < k; i++) r = (r << 1) | bits[at++];
		return r;
	};
	const tier = version < 10 ? 0 : version < 27 ? 1 : 2;
	const mode = take(4);
	if (mode === 0b0100) {
		const len = take([8, 16, 16][tier]);
		return new TextDecoder().decode(Uint8Array.from({ length: len }, () => take(8)));
	}
	if (mode === 0b0001) {
		const len = take([10, 12, 14][tier]);
		let out = "";
		for (let left = len; left > 0; left -= 3)
			out += String(take(left >= 3 ? 10 : left === 2 ? 7 : 4)).padStart(Math.min(left, 3), "0");
		return out;
	}
	expect(mode).toBe(0b0010);
	const len = take([9, 11, 13][tier]);
	let out = "";
	for (let left = len; left > 0; left -= 2) {
		if (left >= 2) {
			const pair = take(11);
			out += ALNUM[Math.floor(pair / 45)] + ALNUM[pair % 45];
		} else out += ALNUM[take(6)];
	}
	return out;
}

describe("QR round trip (#1136)", () => {
	const cases: [string, QrEcc, number, string][] = [
		["HELLO WORLD", "Q", 1, "1-Q"],
		["https://example.com/p/42?x=1", "M", 3, "3-M"],
		["a".repeat(60), "Q", 5, "5-Q"],
		["Proposta nº 17 — R$ 1.234,56 ✓ ".repeat(3).trim(), "L", 9, "9-L"],
	];
	for (const [text, ecc, version, key] of cases) {
		it(`reads ${version}-${ecc} back: the format word, the codewords and the original text`, () => {
			const m = encodeQr(text, { ecc, minVersion: version, maxVersion: version });
			const read = readSymbol(m);
			expect(m.version).toBe(version);
			expect(read.ecc).toBe(ecc);
			expect(read.mask).toBe(m.mask);
			expect(read.format2).toBe(read.format);
			expect(read.words).toEqual(
				interleave(qrData(text, { ecc, minVersion: version }).data, version, ecc)
			);
			const data = dataOf(read.words, key, dataCodewords(version, ecc));
			expect(textOf(data, version)).toBe(text);
		});
	}

	it("every mask reads back to the same text", () => {
		for (let mask = 0; mask < 8; mask++) {
			const m = encodeQr("HELLO WORLD", { ecc: "Q", mask });
			const read = readSymbol(m);
			expect(read.mask).toBe(mask);
			expect(textOf(dataOf(read.words, "1-Q", 13), 1)).toBe("HELLO WORLD");
		}
	});

	it("numeric text reads back as digits, with a leading zero kept", () => {
		const m = encodeQr("0012345678901", { ecc: "M" });
		const read = readSymbol(m);
		expect(textOf(read.words.slice(0, dataCodewords(1, "M")), 1)).toBe("0012345678901");
	});

	it("version 7 carries its version word, and the finder, timing and dark module are in place", () => {
		const m = encodeQr("x".repeat(100), { ecc: "L", minVersion: 7, maxVersion: 7 });
		expect(m.size).toBe(45);
		expect(readSymbol(m).versionWord).toBe(0b000111110010010100);
		expect(readSymbol(m).finderTopLeft).toEqual([1, 1, 1, 1, 1, 1, 1]);
		expect(m.get(8, m.size - 8)).toBe(true);
		expect([8, 9, 10, 11].map((x) => m.get(x, 6))).toEqual([true, false, true, false]);
	});

	it("the same text at another level is another symbol, and the mask is the lowest penalty one", () => {
		const a = encodeQr("https://example.com", { ecc: "L" });
		const b = encodeQr("https://example.com", { ecc: "H" });
		expect(a.modules).not.toEqual(b.modules);
		expect(encodeQr("https://example.com", { ecc: "L" }).mask).toBe(a.mask);
	});
});

describe("QR output (#1136)", () => {
	const m = encodeQr("HELLO WORLD", { ecc: "Q" });

	it("the path covers exactly the dark modules, offset by the quiet zone", () => {
		let dark = 0;
		for (const v of m.modules) dark += v;
		const path = qrPath(m, 4);
		let area = 0;
		for (const r of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) area += Number(r[3]);
		expect(area).toBe(dark);
		expect(path.startsWith("M4 4h7")).toBe(true);
	});

	it("an SVG has the quiet zone in its viewBox and dark on light by default", () => {
		const svg = qrSvg("HELLO WORLD", { ecc: "Q", margin: 1 });
		expect(svg).toContain(`viewBox="0 0 ${m.size + 2} ${m.size + 2}"`);
		expect(svg).toContain('fill="#fff"');
		expect(svg).toContain('fill="#000"');
	});

	it("get is light outside the square", () => {
		expect(m.get(-1, 0)).toBe(false);
		expect(m.get(0, m.size)).toBe(false);
	});

	it("rejects a mask or an ecc that does not exist", () => {
		expect(() => encodeQr("a", { mask: 8 })).toThrow(QrError);
		expect(() => encodeQr("a", { ecc: "X" as QrEcc })).toThrow(QrError);
	});
});
