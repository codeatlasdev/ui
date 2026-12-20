/**
 * The text a PDF reader extracts, in content-stream order: every `(…) Tj` outside an `/Artifact` span
 * (bullets, numbers, boxes and rules are artifacts). Works on the uncompressed PDF `renderBlocksToPdf` writes.
 */
export function pdfWords(pdf: Uint8Array): string[] {
	const src = new TextDecoder("latin1").decode(pdf);
	const words: string[] = [];
	for (const m of src.matchAll(/stream\n([\s\S]*?)endstream/g)) {
		let inArtifact = false;
		for (const line of m[1].split("\n")) {
			if (line.startsWith("/Artifact BMC")) inArtifact = true;
			else if (line === "EMC") inArtifact = false;
			else if (!inArtifact) {
				const t = /^\((.*)\) Tj$/.exec(line);
				if (t) words.push(...unescapePdf(t[1]).split(/\s+/).filter(Boolean));
			}
		}
	}
	return words;
}

function unescapePdf(s: string): string {
	return s.replace(/\\([0-7]{3}|.)/g, (_, c: string) =>
		c.length === 3 ? String.fromCharCode(Number.parseInt(c, 8)) : c
	);
}

/** Number of pages the PDF declares. */
export function pdfPages(pdf: Uint8Array): number {
	const src = new TextDecoder("latin1").decode(pdf);
	return (src.match(/\/Type \/Page\b/g) ?? []).length;
}
