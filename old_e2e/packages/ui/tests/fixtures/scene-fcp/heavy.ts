// Stands in for a WebGL library: a few hundred KB the browser must download and parse, and work done on
// evaluation, like shader compilation and texture decoding.
export const PAYLOAD: string[] = Array.from(
	{ length: 6000 },
	(_, i) => `vertex-${i}-${(i * 2654435761) % 4294967296}-${"x".repeat(40)}`
);

export function burn(): number {
	const t0 = performance.now();
	let n = 0;
	for (let i = 0; i < 80_000_000; i++) n = (n + i * 31) % 1_000_003;
	(globalThis as { __burn?: number[] }).__burn = [t0, performance.now()];
	return n;
}
