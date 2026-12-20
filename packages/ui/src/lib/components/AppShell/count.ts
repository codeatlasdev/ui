/** A nav item's count as drawn: 1200 -> `1.2k`, 123456 -> `123k`; below 1000 as is. The full number stays in the accessible name. */
export function compactCount(n: number): string {
	if (n < 1000) return String(n);
	const k = n / 1000;
	return `${k >= 100 ? Math.round(k) : Math.round(k * 10) / 10}k`;
}
