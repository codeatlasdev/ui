import { describe, expect, it } from "bun:test";
import { chapterAt, cueAt, formatTime, parseVtt, sortChapters } from "../../src/lib/media/vtt.ts";

// #721: captions are parsed and drawn by the library, so the parser is pure and tested alone.
describe("parseVtt (#721)", () => {
	it("reads cues with and without hours, ids and settings", () => {
		const text = [
			"WEBVTT - Title",
			"",
			"NOTE a comment",
			"that spans lines",
			"",
			"intro",
			"00:00:01.000 --> 00:00:03.500 align:center line:90%",
			"Olá, mundo",
			"segunda linha",
			"",
			"01:02.250 --> 01:04.000",
			"Sem horas",
			"",
		].join("\n");
		expect(parseVtt(text)).toEqual([
			{ start: 1, end: 3.5, text: "Olá, mundo\nsegunda linha" },
			{ start: 62.25, end: 64, text: "Sem horas" },
		]);
	});

	it("accepts CRLF, a BOM and a missing final blank line", () => {
		expect(parseVtt("\uFEFFWEBVTT\r\n\r\n00:00:00.000 --> 00:00:01.000\r\nUm")).toEqual([
			{ start: 0, end: 1, text: "Um" },
		]);
	});

	it("drops markup, keeps entities as text and skips broken blocks", () => {
		const text =
			"WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n<v Ana><b>Oi</b> &amp; <i>tchau</i> &lt;3\n\nnot a timing\ntext\n\n00:00:05.000 --> 00:00:04.000\nbackwards\n";
		expect(parseVtt(text)).toEqual([{ start: 0, end: 2, text: "Oi & tchau <3" }]);
	});

	it("returns nothing for an empty or non-VTT file", () => {
		expect(parseVtt("")).toEqual([]);
		expect(parseVtt("<html>404</html>")).toEqual([]);
		expect(
			parseVtt("00:00:00.000 --> 00:00:01.000\nA\n\n00:00:02.000 --> 00:00:03.000\nB")
		).toEqual([]);
	});
});

describe("cueAt (#721)", () => {
	const cues = [
		{ start: 1, end: 3, text: "a" },
		{ start: 3, end: 5, text: "b" },
	];
	it("finds the cue that covers the time, end exclusive", () => {
		expect(cueAt(cues, 0.5)).toBeUndefined();
		expect(cueAt(cues, 1)?.text).toBe("a");
		expect(cueAt(cues, 3)?.text).toBe("b");
		expect(cueAt(cues, 5)).toBeUndefined();
	});
});

describe("chapters (#721)", () => {
	const chapters = [
		{ start: 30, title: "Two" },
		{ start: 0, title: "One" },
		{ start: 60, title: "Three" },
	];
	it("sorts by start", () => {
		expect(sortChapters(chapters).map((c) => c.title)).toEqual(["One", "Two", "Three"]);
	});
	it("chapterAt is the index of the last chapter that started, -1 before the first", () => {
		const s = sortChapters(chapters);
		expect(chapterAt(s, 0)).toBe(0);
		expect(chapterAt(s, 29.9)).toBe(0);
		expect(chapterAt(s, 30)).toBe(1);
		expect(chapterAt(s, 500)).toBe(2);
		expect(chapterAt([{ start: 10, title: "x" }], 5)).toBe(-1);
		expect(chapterAt([], 5)).toBe(-1);
	});
});

describe("formatTime (#721)", () => {
	it("is m:ss, with hours from one hour and 0:00 for a bad number", () => {
		expect(formatTime(0)).toBe("0:00");
		expect(formatTime(65.9)).toBe("1:05");
		expect(formatTime(3725)).toBe("1:02:05");
		expect(formatTime(Number.NaN)).toBe("0:00");
		expect(formatTime(-4)).toBe("0:00");
	});
});
