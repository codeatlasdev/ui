import { describe, expect, it } from "bun:test";
import {
	checkA11y,
	fill,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ChatThreadList from "./ChatThreadList.svelte";

const titles = (c: Element) =>
	[...c.querySelectorAll(".ca-conversation__title")].map((e) => e.textContent?.trim());

// #2355: the search folds accents like every other search of the library.
describe("ChatThreadList search (#2355)", () => {
	it("ignores accents on both sides", async () => {
		const threads = [
			{ id: "1", title: "João" },
			{ id: "2", title: "Joao Silva" },
			{ id: "3", title: "Ana" },
		];
		const { container } = render(ChatThreadList, { searchable: true, threads } as never);
		const field = container.querySelector("input") as HTMLInputElement;
		for (const query of ["joao", "JOÃO"]) {
			await fill(field, "zzz");
			await until(() => titles(container).length === 0);
			await fill(field, query);
			await until(() => titles(container).length > 0);
			expect(titles(container)).toEqual(["João", "Joao Silva"]);
		}
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

// #2356: replies continue in the background, and a row can show its last message.
describe("ChatThreadList lockOthers and preview (#2356)", () => {
	const threads = [
		{ id: "1", title: "A", preview: "Last of A" },
		{ id: "2", title: "B", preview: "Last of B" },
	];
	const rows = (c: Element) => [...c.querySelectorAll<HTMLButtonElement>(".ca-conversation")];
	const previews = (c: Element) =>
		rows(c).map((r) => r.querySelector(".ca-conversation__preview")?.textContent?.trim());

	it("shows the preview, replaced by Responding on the running thread", async () => {
		const { container } = render(ChatThreadList, {
			threads,
			running: "1",
			lockOthers: false,
			onrename: () => {},
		} as never);
		expect(previews(container)).toEqual(["Responding", "Last of B"]);
		expect(rows(container).map((r) => r.disabled)).toEqual([false, false]);
		const actions = [...container.querySelectorAll(".ca-threads__actions button")];
		expect(actions.map((b) => b.getAttribute("aria-label"))).toEqual(["Rename B"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("locks the other rows by default", () => {
		const { container } = render(ChatThreadList, {
			threads,
			running: "1",
			onrename: () => {},
		} as never);
		expect(
			rows(container)[1].getAttribute("aria-disabled") ?? rows(container)[1].disabled
		).not.toBe(false);
		expect(container.querySelector(".ca-threads__actions")).toBeNull();
	});
});
