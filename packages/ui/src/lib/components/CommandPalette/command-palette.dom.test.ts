import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	allByRole,
	checkA11y,
	click,
	fill,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import CommandPalette from "./CommandPalette.svelte";

const Icon = createRawSnippet(() => ({ render: () => "<svg data-icon></svg>" }));
const options = () => allByRole(document.body, "option");

const input = () => document.querySelector<HTMLInputElement>(".ca-cmd-search__input")!;

describe("CommandPalette rows", () => {
	it("shows the shortcut in words and keys, and marks a danger command (#2348)", async () => {
		let ran = 0;
		render(CommandPalette, {
			open: true,
			modules: [],
			onNavigate: () => {},
			commands: [
				{
					id: "d",
					label: "Delete record",
					shortcut: "mod+backspace",
					tone: "danger",
					run: () => ran++,
				},
			],
		});
		const [row] = await until(() => (options().length ? options() : null));
		expect(row.querySelector("kbd [aria-hidden]")?.textContent).toMatch(/Ctrl\+Backspace|⌘⌫/);
		expect(row.querySelector("kbd .ca-sr-only")?.textContent).toMatch(/Backspace/);
		expect(row.classList.contains("ca-cmd-item--danger")).toBe(true);
		expect(input().getAttribute("aria-label")).toBe("Search"); // a placeholder is not a name (#2751)
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await click(row);
		expect(ran).toBe(1);
	});

	const results: { id: string; label: string; [key: string]: unknown }[] = [
		{ id: "1", label: "Invoice 1", path: "/i/1", icon: Icon as never, description: "Overdue" },
		{ id: "2", label: "Invoice 2", path: "/i/2" },
	];

	it("shows a result's icon and description; Enter and click still select (#2376)", async () => {
		const picked: string[] = [];
		render(CommandPalette, {
			open: true,
			modules: [],
			onNavigate: () => {},
			onSelect: (r: { id: string }) => picked.push(r.id),
			search: async () => results,
			searchDebounce: 0,
		});
		await fill(await until(input), "inv");
		const [first, second] = await until(() => (options().length === 2 ? options() : null));
		expect(first.querySelector("[data-icon]")).not.toBeNull();
		expect(first.textContent).toContain("Overdue");
		expect(second.textContent?.trim()).toBe("Invoice 2");
		await press(input(), "ArrowDown");
		await press(input(), "Enter");
		expect(picked).toEqual(["2"]);
	});

	it("renders the result snippet inside the option (#2376)", async () => {
		const paths: string[] = [];
		const result = createRawSnippet<[{ id: string; label: string }, { active: boolean }]>(
			(r, state) => ({
				render: () => `<b>${r().label}:${state().active}</b>`,
			})
		);
		render(CommandPalette, {
			open: true,
			modules: [],
			onNavigate: (path: string) => paths.push(path),
			search: async () => results,
			searchDebounce: 0,
			result,
		});
		await fill(await until(input), "inv");
		const rows = await until(() => (options().length === 2 ? options() : null));
		expect(rows.map((r) => r.querySelector("b")?.textContent)).toEqual([
			"Invoice 1:true",
			"Invoice 2:false",
		]);
		await click(rows[0]);
		expect(paths).toEqual(["/i/1"]);
	});
});

describe("CommandPalette screens", () => {
	it("finds a screen by its description and keywords (#2590)", async () => {
		const items = [
			{ id: "o", label: "Orders", icon: Icon as never, path: "/o", keywords: ["sales"] },
			{ id: "c", label: "Cash", icon: Icon as never, path: "/c", description: "Money in and out" },
		];
		render(CommandPalette, {
			open: true,
			onNavigate: () => {},
			modules: [{ id: "m", label: "Main", icon: Icon as never, basePath: "/o", items }],
		});
		await until(() => options().length === 2 || null);
		for (const [query, label] of [
			["money", "Cash"],
			["sales", "Orders"],
		]) {
			await fill(input(), query);
			await until(() => options()[0]?.textContent?.includes(label) || null);
			expect(options()).toHaveLength(1);
		}
	});

	it("puts a label match before a description match (#2590)", async () => {
		const items = [
			{ id: "c", label: "Cash", icon: Icon as never, path: "/c", description: "Paid orders" },
			{ id: "o", label: "Orders", icon: Icon as never, path: "/o" },
		];
		render(CommandPalette, {
			open: true,
			onNavigate: () => {},
			modules: [{ id: "m", label: "Main", icon: Icon as never, basePath: "/c", items }],
		});
		await until(() => options().length === 2 || null);
		await fill(input(), "orders");
		await until(() => options()[0]?.textContent?.trim().startsWith("Orders") || null);
		expect(options()).toHaveLength(2);
	});
});
