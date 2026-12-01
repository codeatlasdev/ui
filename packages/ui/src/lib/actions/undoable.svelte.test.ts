import { afterEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "../i18n/index.js";
import { toast } from "../stores/toast.svelte.js";
import { undoable } from "./undoable.js";

// #1132: the toast that follows a destructive swipe: one Undo button for 5 s.
afterEach(() => {
	for (const t of [...toast.items]) toast.remove(t.id);
	setLocale("en");
	vi.useRealTimers();
});

describe("undoable (#1132)", () => {
	it("shows a toast with an Undo button; its button runs onUndo", () => {
		const onUndo = vi.fn();
		undoable("Archived", onUndo);
		const [item] = toast.items;
		expect(item.message).toBe("Archived");
		expect(item.action?.label).toBe("Undo");
		item.action?.onClick();
		expect(onUndo).toHaveBeenCalledOnce();
	});

	it("lasts 5 s by default and the label follows the locale", () => {
		vi.useFakeTimers();
		setLocale("pt-BR");
		undoable("Arquivado", () => {});
		expect(toast.items[0].duration).toBe(5000);
		expect(toast.items[0].action?.label).toBe("Desfazer");
		vi.advanceTimersByTime(4999);
		expect(toast.items).toHaveLength(1);
		vi.advanceTimersByTime(1);
		expect(toast.items).toHaveLength(0);
	});

	it("takes a duration and a label", () => {
		undoable("Gone", () => {}, { duration: 9000, label: "Bring back" });
		expect(toast.items[0].duration).toBe(9000);
		expect(toast.items[0].action?.label).toBe("Bring back");
	});
});
