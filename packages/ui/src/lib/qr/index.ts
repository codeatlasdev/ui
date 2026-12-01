// ─── @codeatlasdev/ui/qr ──────────────────────────────────────────────────────
// A QR Code encoder (no dependency) and the QrCode component. The encoder runs anywhere: a server, a worker,
// a test. Load this subpath only on the pages that draw a code.

export type { QrEcc, QrMatrix, QrOptions } from "./encode.js";
export { drawQr, encodeQr, QrError, qrDataUrl, qrPath, qrSvg } from "./encode.js";
export { default as QrCode } from "./QrCode.svelte";
