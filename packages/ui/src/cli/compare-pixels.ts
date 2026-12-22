// The pixel half of `codeatlas-ui compare`: two screenshots counted against each other in the page.
import type { DiffRow } from "./compare.ts";

interface PixelArg {
	a: string;
	b: string;
}

interface PixelResult {
	aSize: [number, number];
	bSize: [number, number];
	diff: number;
	total: number;
}

/** Runs inside the page: decodes both PNG data URLs on a canvas and counts differing pixels. */
export async function comparePixelsInPage({ a, b }: PixelArg): Promise<PixelResult> {
	const load = (src: string) => {
		const { promise, resolve, reject } = Promise.withResolvers<HTMLImageElement>();
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error("could not decode screenshot"));
		img.src = src;
		return promise;
	};
	const [ia, ib] = await Promise.all([load(a), load(b)]);
	const aSize: [number, number] = [ia.naturalWidth, ia.naturalHeight];
	const bSize: [number, number] = [ib.naturalWidth, ib.naturalHeight];
	if (aSize[0] !== bSize[0] || aSize[1] !== bSize[1]) return { aSize, bSize, diff: 0, total: 0 };
	const data = (img: HTMLImageElement) => {
		const canvas = document.createElement("canvas");
		canvas.width = img.naturalWidth;
		canvas.height = img.naturalHeight;
		const ctx = canvas.getContext("2d");
		if (!ctx) throw new Error("no 2d canvas");
		ctx.drawImage(img, 0, 0);
		return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
	};
	const da = data(ia);
	const db = data(ib);
	let diff = 0;
	for (let i = 0; i < da.length; i += 4)
		if (
			da[i] !== db[i] ||
			da[i + 1] !== db[i + 1] ||
			da[i + 2] !== db[i + 2] ||
			da[i + 3] !== db[i + 3]
		)
			diff++;
	return { aSize, bSize, diff, total: da.length / 4 };
}

export function pixelRow(viewport: number, r: PixelResult): DiffRow | null {
	const size = (s: [number, number]) => `${s[0]}x${s[1]}`;
	if (r.aSize[0] !== r.bSize[0] || r.aSize[1] !== r.bSize[1])
		return {
			key: "page",
			viewport,
			property: "pixels",
			a: size(r.aSize),
			b: size(r.bSize),
			deviation: 100,
		};
	if (r.diff === 0) return null;
	const pct = Math.round((r.diff / r.total) * 10000) / 100;
	return {
		key: "page",
		viewport,
		property: "pixels",
		a: size(r.aSize),
		b: `${r.diff}px differ`,
		deviation: pct,
	};
}
