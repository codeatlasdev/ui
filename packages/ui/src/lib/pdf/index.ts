// ─── @codeatlasdev/ui/pdf ─────────────────────────────────────────────────────
// Capture an element at 3x and put it on A4 landscape pages. Needs the optional peers `html-to-image`
// (captureElement) and `jspdf` (createPdf), loaded when the function runs; without one, a PdfDependencyError.

export type {
	CaptureOptions,
	PagePlan,
	PdfFormat,
	PdfOptions,
	PdfPage,
	PdfPeer,
	PeerLoader,
	PlanInput,
} from "./pdf.js";
export {
	captureElement,
	createPdf,
	downloadPdf,
	PdfDependencyError,
	pagePlan,
	pdfFromElement,
} from "./pdf.js";
