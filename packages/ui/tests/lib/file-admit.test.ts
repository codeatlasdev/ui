import { describe, expect, it } from "bun:test";
import { admitFiles, byteLimit, matchesAccept } from "../../src/lib/components/FileUpload/files.js";

const MIB = 1024 * 1024;
/** A file of a given type and size without allocating its bytes. */
const file = (name: string, type: string, size = 10) => {
	const f = new File([""], name, { type });
	Object.defineProperty(f, "size", { value: size });
	return f;
};

describe("matchesAccept (#1159)", () => {
	it("reads extensions, families and exact types, ignoring case", () => {
		expect(matchesAccept(file("a.PDF", "application/pdf"), ".pdf")).toBe(true);
		expect(matchesAccept(file("a.png", "image/png"), "image/*")).toBe(true);
		expect(matchesAccept(file("a.png", "image/png"), "application/pdf, image/png")).toBe(true);
		expect(matchesAccept(file("a.exe", "application/x-msdownload"), "image/*,.pdf")).toBe(false);
		expect(matchesAccept(file("a.exe", ""), undefined)).toBe(true);
		expect(matchesAccept(file("a.exe", ""), "")).toBe(true);
	});
});

describe("byteLimit (#1159)", () => {
	const bytesByMime = {
		"image/png": 5 * MIB,
		"image/*": 10 * MIB,
		"application/pdf": 20 * MIB,
		"*": MIB,
	};
	it("takes the exact type, then the family, then the rest", () => {
		expect(byteLimit(file("a", "image/png"), bytesByMime)).toBe(5 * MIB);
		expect(byteLimit(file("a", "image/webp"), bytesByMime)).toBe(10 * MIB);
		expect(byteLimit(file("a", "application/pdf"), bytesByMime)).toBe(20 * MIB);
		expect(byteLimit(file("a", "text/plain"), bytesByMime)).toBe(MIB);
		expect(byteLimit(file("a", "text/plain"), { "image/*": MIB })).toBeUndefined();
		expect(byteLimit(file("a", "text/plain"), undefined)).toBeUndefined();
	});
});

describe("admitFiles (#1159)", () => {
	const limits = { count: 4, bytesByMime: { "image/*": 10 * MIB, "application/pdf": 20 * MIB } };

	it("refuses the fifth of five files for the count, and takes the first four", () => {
		const picked = Array.from({ length: 5 }, (_, i) => file(`${i}.png`, "image/png"));
		const { accepted, rejected } = admitFiles(picked, { limits });
		expect(accepted.map((f) => f.name)).toEqual(["0.png", "1.png", "2.png", "3.png"]);
		expect(rejected).toEqual([{ file: picked[4], reason: "count", limit: 4 }]);
	});

	it("counts the files already attached and those still uploading", () => {
		const picked = [file("a.png", "image/png"), file("b.png", "image/png")];
		const { accepted, rejected } = admitFiles(picked, { limits, taken: 3 });
		expect(accepted).toEqual([picked[0]]);
		expect(rejected.map((r) => r.reason)).toEqual(["count"]);
	});

	it("an image of 11 MiB is refused for its size and a PDF of 19 MiB is taken", () => {
		const big = file("big.jpg", "image/jpeg", 11 * MIB);
		const pdf = file("doc.pdf", "application/pdf", 19 * MIB);
		const { accepted, rejected } = admitFiles([big, pdf], { limits });
		expect(accepted).toEqual([pdf]);
		expect(rejected).toEqual([{ file: big, reason: "size", limit: 10 * MIB }]);
	});

	it("maxSize and bytesByMime both apply: the tighter wins", () => {
		const f = file("a.png", "image/png", 3 * MIB);
		expect(admitFiles([f], { maxSize: 2 * MIB, limits }).rejected[0]?.limit).toBe(2 * MIB);
		expect(admitFiles([f], { maxSize: 20 * MIB, limits }).accepted).toEqual([f]);
	});

	it("a file of a type that is not accepted is refused and does not use a place", () => {
		const exe = file("run.exe", "application/x-msdownload");
		const ok = file("a.png", "image/png");
		const { accepted, rejected } = admitFiles([exe, ok], {
			accept: "image/*,.pdf",
			limits: { count: 1 },
		});
		expect(accepted).toEqual([ok]);
		expect(rejected).toEqual([{ file: exe, reason: "type" }]);
	});

	it("takes everything when nothing limits", () => {
		const picked = [file("a", "text/plain"), file("b", "")];
		expect(admitFiles(picked).accepted).toEqual(picked);
	});
});
