import { beforeEach, describe, expect, it } from "bun:test";
import {
	filterReleases,
	groupByDate,
	markSeen,
	type ReleaseNote,
	readSeen,
	unseenReleases,
} from "../../src/lib/components/ReleaseNotes/release-notes.js";

const r = (version: string, date: string | Date, over: Partial<ReleaseNote> = {}): ReleaseNote => ({
	version,
	date,
	...over,
});
const store = new Map<string, string>();
beforeEach(() => {
	store.clear();
	Object.defineProperty(globalThis, "localStorage", {
		configurable: true,
		value: {
			getItem: (k: string) => store.get(k) ?? null,
			setItem: (k: string, v: string) => void store.set(k, v),
			removeItem: (k: string) => void store.delete(k),
		},
	});
});

describe("groupByDate", () => {
	it("groups releases of the same day, newest day first", () => {
		const groups = groupByDate([
			r("1.0.0", "2026-10-01"),
			r("1.2.0", "2026-11-20"),
			r("1.1.1", "2026-11-20T18:00:00Z"),
			r("1.1.0", "2026-11-02"),
		]);
		expect(groups.map((g) => [g.date, g.releases.map((x) => x.version)])).toEqual([
			["2026-11-20", ["1.2.0", "1.1.1"]],
			["2026-11-02", ["1.1.0"]],
			["2026-10-01", ["1.0.0"]],
		]);
	});

	it("reads a Date by its UTC day and keeps the input order inside a day", () => {
		const groups = groupByDate([r("b", new Date("2026-11-20T03:00:00Z")), r("a", "2026-11-20")]);
		expect(groups).toHaveLength(1);
		expect(groups[0].releases.map((x) => x.version)).toEqual(["b", "a"]);
	});

	it("returns no groups for no releases", () => {
		expect(groupByDate([])).toEqual([]);
	});
});

describe("filterReleases", () => {
	const list = [
		r("1.0.0", "2026-11-01", { title: "Pagamento por Pix", body: "Novo fluxo" }),
		r("1.1.0", "2026-11-02", {
			title: "Agenda",
			changes: [{ text: "Arraste para mover um compromisso" }],
		}),
	];

	it("finds without accents or case, in title, body and changes", () => {
		expect(filterReleases(list, "pagamento").map((x) => x.version)).toEqual(["1.0.0"]);
		expect(filterReleases(list, "PAGAMENTO").map((x) => x.version)).toEqual(["1.0.0"]);
		expect(filterReleases(list, "fluxo").map((x) => x.version)).toEqual(["1.0.0"]);
		expect(filterReleases(list, "compromisso").map((x) => x.version)).toEqual(["1.1.0"]);
		expect(filterReleases(list, "pagámento").map((x) => x.version)).toEqual(["1.0.0"]);
		const accented = [r("2.0.0", "2026-11-03", { title: "Atualização de saldo" })];
		expect(filterReleases(accented, "atualizacao")).toHaveLength(1);
		expect(filterReleases(accented, "ATUALIZAÇÃO")).toHaveLength(1);
	});

	it("needs every word, and an empty query keeps everything", () => {
		expect(filterReleases(list, "pix agenda")).toEqual([]);
		expect(filterReleases(list, "novo pix")).toHaveLength(1);
		expect(filterReleases(list, "  ")).toHaveLength(2);
	});
});

describe("unseenReleases and the seen version", () => {
	const list = [r("3", "2026-11-03"), r("2", "2026-11-02"), r("1", "2026-11-01")];

	it("everything is unseen on a first visit, capped by max", () => {
		expect(unseenReleases(list, undefined, 2).map((x) => x.version)).toEqual(["3", "2"]);
	});

	it("only what is newer than the seen version", () => {
		expect(unseenReleases(list, "2", 5).map((x) => x.version)).toEqual(["3"]);
		expect(unseenReleases(list, "3", 5)).toEqual([]);
	});

	it("sorts by date, so the input order does not matter", () => {
		expect(unseenReleases([list[2], list[0], list[1]], "1", 5).map((x) => x.version)).toEqual([
			"3",
			"2",
		]);
	});

	it("a seen version that is not in the list counts as unseen", () => {
		expect(unseenReleases(list, "0.9", 5)).toHaveLength(3);
	});

	it("markSeen is read back by readSeen, per key", () => {
		expect(readSeen("k")).toBeUndefined();
		markSeen("k", "3");
		expect(readSeen("k")).toBe("3");
		expect(readSeen("other")).toBeUndefined();
	});
});
