import { describe, expect, it } from "bun:test";
import { filesToKeep } from "../../../../site/scripts/keep-assets.ts";

describe("files of recent deploys (#2785)", () => {
	const now = new Date("2026-12-23T12:00:00Z");
	const live = {
		"Button.new.js": "2026-12-23T10:00:00Z",
		"Old.a.js": "2026-12-20T10:00:00Z",
		"Older.b.css": "2026-12-10T10:00:00Z",
		"Gone.c.js": "2026-12-01T10:00:00Z",
		"../../etc/x": "2026-12-23T10:00:00Z",
		"Bad.d.js": "not a date",
	};
	const names = (built: string[], room: number) =>
		filesToKeep(live, new Set(built), now, room).map(([file]) => file);

	it("keeps what the last 14 days had and this build has not, newest first", () => {
		expect(names(["Button.new.js"], 100)).toEqual(["Old.a.js", "Older.b.css"]);
	});

	it("gives up the oldest when the deploy is full", () => {
		expect(names([], 2)).toEqual(["Button.new.js", "Old.a.js"]);
		expect(names([], -5)).toEqual([]);
	});
});
