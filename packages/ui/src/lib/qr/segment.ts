// The data of a QR code: which mode a text takes, how long it is in bits, and the bits.

const ALNUM = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

export type Mode = "numeric" | "alphanumeric" | "byte";

const MODE_BITS: Record<Mode, number> = { numeric: 0b0001, alphanumeric: 0b0010, byte: 0b0100 };

function countBits(mode: Mode, version: number): number {
	const tier = version < 10 ? 0 : version < 27 ? 1 : 2;
	return { numeric: [10, 12, 14], alphanumeric: [9, 11, 13], byte: [8, 16, 16] }[mode][tier];
}

export function pickMode(text: string): Mode {
	if (/^[0-9]*$/.test(text)) return "numeric";
	for (const ch of text) if (!ALNUM.includes(ch)) return "byte";
	return "alphanumeric";
}

/** The length of `segmentBits`, without building them. */
export function segmentLength(
	text: string,
	mode: Mode,
	bytes: Uint8Array,
	version: number
): number {
	const n = text.length;
	const payload =
		mode === "numeric"
			? Math.floor(n / 3) * 10 + [0, 4, 7][n % 3]
			: mode === "alphanumeric"
				? Math.floor(n / 2) * 11 + (n % 2) * 6
				: bytes.length * 8;
	return 4 + countBits(mode, version) + payload;
}

class Bits {
	readonly bits: number[] = [];
	push(value: number, length: number): void {
		for (let i = length - 1; i >= 0; i--) this.bits.push((value >>> i) & 1);
	}
}

export function segmentBits(text: string, mode: Mode, bytes: Uint8Array, version: number): Bits {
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
