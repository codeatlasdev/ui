import { describe, expect, it } from "bun:test";
import {
	captureElement,
	createPdf,
	PdfDependencyError,
	pagePlan,
	pdfFromElement,
} from "../../src/lib/pdf/pdf.ts";

/** A jsPDF stand-in that records what it is asked to draw. */
function fakeJsPdf() {
	const calls: unknown[][] = [];
	class JsPdf {
		static last: JsPdf;
		options: unknown;
		constructor(options: unknown) {
			this.options = options;
			JsPdf.last = this;
		}
		addImage(...args: unknown[]) {
			calls.push(["addImage", ...args]);
		}
		addPage() {
			calls.push(["addPage"]);
		}
		output(kind: string) {
			calls.push(["output", kind]);
			return new Blob(["%PDF"], { type: "application/pdf" });
		}
	}
	return { calls, module: { jsPDF: JsPdf }, JsPdf };
}

describe("pagePlan (#1136)", () => {
	it("A4 landscape is 297 x 210 mm and a wide image keeps its margin on every side", () => {
		const p = pagePlan({ image: { width: 2400, height: 1200 }, margin: 10 });
		expect(p.page).toEqual({ width: 297, height: 210 });
		expect(p.x).toBeGreaterThanOrEqual(10);
		expect(p.y).toBeGreaterThanOrEqual(10);
		expect(p.x + p.width).toBeLessThanOrEqual(287 + 1e-9);
		expect(p.y + p.height).toBeLessThanOrEqual(200 + 1e-9);
		expect(p.width / p.height).toBeCloseTo(2, 6);
	});

	it("a tall image is limited by the height and centred across", () => {
		const p = pagePlan({ image: { width: 1000, height: 2000 }, margin: 10 });
		expect(p.height).toBeCloseTo(190, 6);
		expect(p.width).toBeCloseTo(95, 6);
		expect(p.x).toBeCloseTo((297 - 95) / 2, 6);
		expect(p.y).toBeCloseTo(10, 6);
	});

	it("portrait swaps the sides, letter and a custom size are known", () => {
		expect(pagePlan({ image: { width: 1, height: 1 }, orientation: "portrait" }).page).toEqual({
			width: 210,
			height: 297,
		});
		expect(pagePlan({ image: { width: 1, height: 1 }, format: "letter" }).page).toEqual({
			width: 279.4,
			height: 215.9,
		});
		expect(pagePlan({ image: { width: 1, height: 1 }, format: [100, 50] }).page).toEqual({
			width: 100,
			height: 50,
		});
	});

	it("rejects an image with no size and a margin that eats the page", () => {
		expect(() => pagePlan({ image: { width: 0, height: 10 } })).toThrow(RangeError);
		expect(() => pagePlan({ image: { width: 10, height: 10 }, margin: 120 })).toThrow(RangeError);
	});
});

describe("createPdf (#1136)", () => {
	it("one A4 landscape page per image, placed by the plan, in a blob", async () => {
		const { calls, module, JsPdf } = fakeJsPdf();
		const blob = await createPdf(
			[
				{ image: "data:image/png;base64,AAAA", width: 2400, height: 1200 },
				{ image: "data:image/jpeg;base64,BBBB", width: 1000, height: 2000 },
			],
			{ margin: 10, load: async () => module }
		);
		expect(blob.type).toBe("application/pdf");
		expect(JsPdf.last.options).toEqual({ orientation: "landscape", unit: "mm", format: "a4" });
		expect(calls.map((c) => c[0])).toEqual(["addImage", "addPage", "addImage", "output"]);
		const [, data, kind, x, y, w, h] = calls[0] as [
			string,
			string,
			string,
			number,
			number,
			number,
			number,
		];
		expect([data, kind]).toEqual(["data:image/png;base64,AAAA", "PNG"]);
		expect(w).toBeCloseTo(277, 6);
		expect(h).toBeCloseTo(138.5, 6);
		expect(x).toBeCloseTo(10, 6);
		expect(y).toBeCloseTo((210 - 138.5) / 2, 6);
		expect((calls[2] as unknown[])[2]).toBe("JPEG");
		expect(calls[3]).toEqual(["output", "blob"]);
	});

	it("a canvas page reads its own size and its data URL", async () => {
		const { calls, module } = fakeJsPdf();
		const canvas = { width: 900, height: 450, toDataURL: () => "data:image/png;base64,CCCC" };
		await createPdf([{ image: canvas as unknown as HTMLCanvasElement }], {
			load: async () => module,
		});
		const [, data, , , , w] = calls[0] as [string, string, string, number, number, number];
		expect(data).toBe("data:image/png;base64,CCCC");
		expect(w).toBeCloseTo(277, 6);
	});

	it("without pages it throws instead of making an empty document", async () => {
		const { module } = fakeJsPdf();
		await expect(createPdf([], { load: async () => module })).rejects.toThrow(RangeError);
	});

	it("an image given as a string needs its size", async () => {
		const { module } = fakeJsPdf();
		await expect(
			createPdf([{ image: "data:image/png;base64,AAAA" }], { load: async () => module })
		).rejects.toThrow(/width and height/);
	});
});

describe("optional peers (#1136)", () => {
	it("a missing jspdf is a PdfDependencyError that names the package and the install command", async () => {
		const load = async (name: string) => {
			throw new Error(`Cannot find package '${name}'`);
		};
		const error = await createPdf([{ image: "data:image/png;base64,AA", width: 1, height: 1 }], {
			load,
		}).catch((e) => e);
		expect(error).toBeInstanceOf(PdfDependencyError);
		expect(error.peer).toBe("jspdf");
		expect(error.message).toContain('"jspdf"');
		expect(error.message).toContain("bun add jspdf");
		expect(error.cause).toBeInstanceOf(Error);
	});

	it("a missing html-to-image is the same error for captureElement", async () => {
		const load = async () => {
			throw new Error("nope");
		};
		const error = await captureElement({} as HTMLElement, { load }).catch((e) => e);
		expect(error).toBeInstanceOf(PdfDependencyError);
		expect(error.peer).toBe("html-to-image");
	});

	it("a module with the wrong shape is reported as the dependency, not as a TypeError", async () => {
		const error = await createPdf([{ image: "data:image/png;base64,AA", width: 1, height: 1 }], {
			load: async () => ({}),
		}).catch((e) => e);
		expect(error).toBeInstanceOf(PdfDependencyError);
	});

	it("nothing is loaded until a function runs: importing the module asks for no peer", async () => {
		const asked: string[] = [];
		const { module } = fakeJsPdf();
		await createPdf([{ image: "data:image/png;base64,AA", width: 1, height: 1 }], {
			load: async (name) => {
				asked.push(name);
				return module;
			},
		});
		expect(asked).toEqual(["jspdf"]);
	});
});

describe("captureElement (#1136)", () => {
	it("captures at 3x by default and passes the background", async () => {
		const seen: unknown[] = [];
		const canvas = { width: 3000, height: 1500 };
		const load = async () => ({
			toCanvas: async (el: unknown, o: unknown) => {
				seen.push(el, o);
				return canvas;
			},
		});
		const el = {} as HTMLElement;
		expect(await captureElement(el, { load, background: "#fff" })).toBe(canvas as never);
		expect(seen).toEqual([el, { pixelRatio: 3, backgroundColor: "#fff", cacheBust: true }]);
	});

	it("rejects a scale that is not a positive number", async () => {
		await expect(
			captureElement({} as HTMLElement, { scale: 0, load: async () => ({}) })
		).rejects.toThrow(RangeError);
	});

	it("pdfFromElement captures at 3x and puts the canvas on one A4 landscape page", async () => {
		const { calls, module, JsPdf } = fakeJsPdf();
		const seen: unknown[] = [];
		const canvas = { width: 3000, height: 1500, toDataURL: () => "data:image/png;base64,ZZ" };
		await pdfFromElement({} as HTMLElement, {
			load: async (name) =>
				name === "jspdf"
					? module
					: {
							toCanvas: async (_: unknown, o: unknown) => {
								seen.push(o);
								return canvas;
							},
						},
		});
		expect((seen[0] as { pixelRatio: number }).pixelRatio).toBe(3);
		expect(JsPdf.last.options).toEqual({ orientation: "landscape", unit: "mm", format: "a4" });
		expect(calls.filter((c) => c[0] === "addImage")).toHaveLength(1);
	});
});
