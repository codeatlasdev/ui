// ─── @codeatlasdev/ui/pdf: a picture of the screen, on paper, in the browser ─────────────────
//
// `captureElement` draws an element to a canvas (at 3x by default, sharp on paper) and `createPdf`
// puts canvases or pictures on pages, one each. Both need an optional peer, loaded only when the
// function runs: `html-to-image` for the capture, `jspdf` for the document. Without it you get a
// `PdfDependencyError` that names the package, never a failed import deep in a bundle.
//
//   const canvas = await captureElement(proposalEl);                // 3x
//   const pdf = await createPdf([{ image: canvas }]);               // A4 landscape, 10 mm margin
//   await downloadPdf(pdf, "proposal.pdf");

/** Peers this subpath may load. */
export type PdfPeer = "jspdf" | "html-to-image";

/** A page size in millimetres, or a name: `a4` (default), `a3`, `a5`, `letter`, `legal`. */
export type PdfFormat = "a3" | "a4" | "a5" | "letter" | "legal" | [number, number];

const SIZES: Record<string, [number, number]> = {
	a3: [297, 420],
	a4: [210, 297],
	a5: [148, 210],
	letter: [215.9, 279.4],
	legal: [215.9, 355.6],
};

export class PdfDependencyError extends Error {
	readonly peer: PdfPeer;
	constructor(peer: PdfPeer, cause?: unknown) {
		super(
			`[ca-ui] @codeatlasdev/ui/pdf needs the optional peer "${peer}", which could not be loaded: bun add ${peer}`,
			{ cause }
		);
		this.name = "PdfDependencyError";
		this.peer = peer;
	}
}

/**
 * How a peer is loaded. The default is a dynamic `import(name)` the bundler does not follow, so an app that
 * never calls this subpath does not need the package; where that cannot resolve in the browser, pass your
 * own: `load: (name) => name === "jspdf" ? import("jspdf") : import("html-to-image")`.
 */
export type PeerLoader = (name: PdfPeer) => Promise<unknown>;

const defaultLoad: PeerLoader = (name) => import(/* @vite-ignore */ name);

async function peer<T>(
	name: PdfPeer,
	load: PeerLoader | undefined,
	pick: (m: Record<string, unknown>) => T | undefined
): Promise<T> {
	let found: T | undefined;
	let cause: unknown;
	try {
		const mod = (await (load ?? defaultLoad)(name)) as Record<string, unknown>;
		found = pick(mod) ?? pick((mod?.default ?? {}) as Record<string, unknown>);
	} catch (error) {
		cause = error;
	}
	if (found === undefined) throw new PdfDependencyError(name, cause);
	return found;
}

export interface PlanInput {
	/** The picture's size in any unit: only its ratio counts. */
	image: { width: number; height: number };
	/** Default `a4`. */
	format?: PdfFormat;
	/** Default `landscape`. */
	orientation?: "landscape" | "portrait";
	/** Blank border in millimetres, all round. Default 10. */
	margin?: number;
}

export interface PagePlan {
	/** The page in millimetres. */
	page: { width: number; height: number };
	/** Where the picture goes, millimetres from the top left, its ratio kept and centred inside the margins. */
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Fits a picture on a page, inside the margin and centred, without cutting or stretching it. */
export function pagePlan({
	image,
	format = "a4",
	orientation = "landscape",
	margin = 10,
}: PlanInput): PagePlan {
	const [short, long] = typeof format === "string" ? SIZES[format] : format;
	if (!short || !long) throw new RangeError(`[ca-ui] unknown page format ${String(format)}`);
	const page =
		orientation === "landscape"
			? { width: Math.max(short, long), height: Math.min(short, long) }
			: { width: Math.min(short, long), height: Math.max(short, long) };
	if (!(image.width > 0 && image.height > 0))
		throw new RangeError("[ca-ui] the picture needs a width and height above 0");
	const room = { width: page.width - 2 * margin, height: page.height - 2 * margin };
	if (!(room.width > 0 && room.height > 0))
		throw new RangeError(`[ca-ui] a margin of ${margin} mm leaves no room on the page`);
	const scale = Math.min(room.width / image.width, room.height / image.height);
	const width = image.width * scale;
	const height = image.height * scale;
	return {
		page,
		x: margin + (room.width - width) / 2,
		y: margin + (room.height - height) / 2,
		width,
		height,
	};
}

export interface CaptureOptions {
	/** Device pixels per CSS pixel. Default 3, sharp on paper. */
	scale?: number;
	/** Fill behind transparent parts. Default none: the element's own background. */
	background?: string;
	load?: PeerLoader;
}

/** Draws an element to a canvas at `scale` (3 by default). Needs the optional peer `html-to-image`. */
export async function captureElement(
	element: HTMLElement,
	{ scale = 3, background, load }: CaptureOptions = {}
): Promise<HTMLCanvasElement> {
	if (!(scale > 0)) throw new RangeError(`[ca-ui] scale must be above 0, got ${scale}`);
	const toCanvas = await peer<(el: HTMLElement, o: object) => Promise<HTMLCanvasElement>>(
		"html-to-image",
		load,
		(m) => (typeof m.toCanvas === "function" ? (m.toCanvas as never) : undefined)
	);
	return toCanvas(element, { pixelRatio: scale, backgroundColor: background, cacheBust: true });
}

export interface PdfPage {
	/** A canvas, or a `data:` URL of a PNG or JPEG (then give `width` and `height`). */
	image: HTMLCanvasElement | string;
	/** The picture's size in pixels; read from a canvas, required for a URL. */
	width?: number;
	height?: number;
}

export interface PdfOptions {
	format?: PdfFormat;
	orientation?: "landscape" | "portrait";
	/** Millimetres. Default 10. */
	margin?: number;
	load?: PeerLoader;
}

interface JsPdfDoc {
	addImage(data: string, kind: string, x: number, y: number, w: number, h: number): void;
	addPage(): void;
	output(kind: "blob"): Blob;
}

/** One page per picture, each fitted by `pagePlan` (A4 landscape, 10 mm margin by default). Needs the optional peer `jspdf`. */
export async function createPdf(
	pages: PdfPage[],
	{ format = "a4", orientation = "landscape", margin = 10, load }: PdfOptions = {}
): Promise<Blob> {
	if (pages.length === 0) throw new RangeError("[ca-ui] createPdf needs at least one page");
	const prepared = pages.map(({ image, width, height }) => {
		const url = typeof image === "string" ? image : image.toDataURL("image/png");
		const w = width ?? (typeof image === "string" ? undefined : image.width);
		const h = height ?? (typeof image === "string" ? undefined : image.height);
		if (!(w && h))
			throw new RangeError("[ca-ui] a picture given as a URL needs its width and height");
		return { url, plan: pagePlan({ image: { width: w, height: h }, format, orientation, margin }) };
	});
	const JsPdf = await peer<new (o: object) => JsPdfDoc>("jspdf", load, (m) =>
		typeof m.jsPDF === "function" ? (m.jsPDF as never) : undefined
	);
	const doc = new JsPdf({ orientation, unit: "mm", format });
	prepared.forEach(({ url, plan }, i) => {
		if (i > 0) doc.addPage();
		doc.addImage(
			url,
			/^data:image\/jpe?g/i.test(url) ? "JPEG" : "PNG",
			plan.x,
			plan.y,
			plan.width,
			plan.height
		);
	});
	return doc.output("blob");
}

/** `captureElement` then `createPdf`: the element on one page, 3x, A4 landscape unless told otherwise. */
export async function pdfFromElement(
	element: HTMLElement,
	options: PdfOptions & CaptureOptions = {}
): Promise<Blob> {
	const image = await captureElement(element, options);
	return createPdf([{ image }], options);
}

/** Saves a blob as a file through a temporary link (browser only). */
export function downloadPdf(blob: Blob, filename: string): void {
	if (typeof document === "undefined") throw new Error("[ca-ui] downloadPdf needs a browser");
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
	document.body.append(a);
	a.click();
	a.remove();
	// The click has started the download; the URL can go on the next turn.
	setTimeout(() => URL.revokeObjectURL(url), 0);
}
