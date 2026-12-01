import { describe, expect, it } from "bun:test";
import {
	applyTrigger,
	createTypingThrottle,
	filterFiles,
	findTrigger,
	formatBytes,
	sendsOn,
} from "../src/lib/components/Chat/composer.js";

const key = (o: Partial<KeyboardEvent> & { key: string }) => ({
	shiftKey: false,
	ctrlKey: false,
	metaKey: false,
	isComposing: false,
	keyCode: 13,
	...o,
});

describe("sendsOn: the Enter matrix (#666)", () => {
	it("enter mode: Enter sends, Shift+Enter does not, Ctrl/Cmd+Enter does not", () => {
		expect(sendsOn("enter", key({ key: "Enter" }))).toBe(true);
		expect(sendsOn("enter", key({ key: "Enter", shiftKey: true }))).toBe(false);
		expect(sendsOn("enter", key({ key: "Enter", ctrlKey: true }))).toBe(false);
		expect(sendsOn("enter", key({ key: "Enter", metaKey: true }))).toBe(false);
	});

	it("mod-enter mode: only Ctrl or Cmd+Enter sends", () => {
		expect(sendsOn("mod-enter", key({ key: "Enter" }))).toBe(false);
		expect(sendsOn("mod-enter", key({ key: "Enter", shiftKey: true }))).toBe(false);
		expect(sendsOn("mod-enter", key({ key: "Enter", ctrlKey: true }))).toBe(true);
		expect(sendsOn("mod-enter", key({ key: "Enter", metaKey: true }))).toBe(true);
	});

	it("never sends during an IME composition, in either mode", () => {
		expect(sendsOn("enter", key({ key: "Enter", isComposing: true }))).toBe(false);
		expect(sendsOn("enter", key({ key: "Enter", keyCode: 229 }))).toBe(false);
		expect(sendsOn("mod-enter", key({ key: "Enter", ctrlKey: true, isComposing: true }))).toBe(
			false
		);
	});

	it("other keys never send", () => {
		expect(sendsOn("enter", key({ key: "a" }))).toBe(false);
		expect(sendsOn("mod-enter", key({ key: "Tab", ctrlKey: true }))).toBe(false);
	});
});

describe("findTrigger and applyTrigger (#666)", () => {
	const chars = ["@", ":"];

	it("finds a trigger at the start and after whitespace, with what was typed", () => {
		expect(findTrigger("@an", 3, chars)).toEqual({ char: "@", query: "an", start: 0 });
		expect(findTrigger("hi @ana", 7, chars)).toEqual({ char: "@", query: "ana", start: 3 });
		expect(findTrigger("hi\n:smi", 7, chars)).toEqual({ char: ":", query: "smi", start: 3 });
		expect(findTrigger("hi @", 4, chars)).toEqual({ char: "@", query: "", start: 3 });
	});

	it("finds the trigger the caret is in, not one further on", () => {
		expect(findTrigger("@ana and @bob", 4, chars)).toEqual({ char: "@", query: "ana", start: 0 });
		expect(findTrigger("@ana and @bob", 13, chars)).toEqual({ char: "@", query: "bob", start: 9 });
	});

	it("is not a trigger inside a word, such as an e-mail, or after a space", () => {
		expect(findTrigger("a@b.c", 5, chars)).toBeNull();
		expect(findTrigger("hi @ana ", 8, chars)).toBeNull();
		expect(findTrigger("plain", 5, chars)).toBeNull();
		expect(findTrigger("", 0, chars)).toBeNull();
	});

	it("applyTrigger replaces the trigger and its query, keeping the rest, and moves the caret after it", () => {
		expect(applyTrigger("hi @an there", 6, 3, "@Ana ")).toEqual({
			text: "hi @Ana  there",
			caret: 8,
		});
		expect(applyTrigger("@a", 2, 0, "<@42> ")).toEqual({ text: "<@42> ", caret: 6 });
	});
});

describe("createTypingThrottle (#666)", () => {
	it("calls at once, then at most every interval, and again after reset", () => {
		let t = 0;
		let calls = 0;
		const th = createTypingThrottle(
			() => calls++,
			8000,
			() => t
		);
		th.ping();
		th.ping();
		t = 7999;
		th.ping();
		expect(calls).toBe(1);
		t = 8000;
		th.ping();
		expect(calls).toBe(2);
		th.reset();
		th.ping();
		expect(calls).toBe(3);
	});
});

describe("filterFiles and formatBytes (#666)", () => {
	const f = (name: string, type: string, size = 10) =>
		new File([new Uint8Array(size)], name, { type });

	it("accepts by mime, wildcard and extension", () => {
		const r = filterFiles(
			[f("a.png", "image/png"), f("b.pdf", "application/pdf"), f("c.txt", "text/plain")],
			{
				accept: "image/*,.pdf",
			}
		);
		expect(r.ok.map((x) => x.name)).toEqual(["a.png", "b.pdf"]);
		expect(r.rejected).toEqual([{ file: expect.anything(), reason: "type" }]);
		expect(r.rejected[0].file.name).toBe("c.txt");
	});

	it("rejects by size and by the slots left, in order", () => {
		const r = filterFiles(
			[f("a", "x/y", 5), f("b", "x/y", 500), f("c", "x/y", 5), f("d", "x/y", 5)],
			{
				maxSize: 100,
				room: 2,
			}
		);
		expect(r.ok.map((x) => x.name)).toEqual(["a", "c"]);
		expect(r.rejected.map((x) => `${x.file.name}:${x.reason}`)).toEqual(["b:size", "d:count"]);
	});

	it("takes anything with no rules", () => {
		expect(filterFiles([f("a", "")], {}).ok.length).toBe(1);
	});

	it("formatBytes", () => {
		expect(formatBytes(820)).toBe("820 B");
		expect(formatBytes(12 * 1024)).toBe("12 kB");
		expect(formatBytes(3.4 * 1024 * 1024)).toBe("3.4 MB");
	});
});
