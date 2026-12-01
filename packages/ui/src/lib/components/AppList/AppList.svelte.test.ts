import { createRawSnippet } from "svelte";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import AppList from "./AppList.svelte";
import Harness from "./AppListHarness.test.svelte";

const snip = (html: string) => createRawSnippet(() => ({ render: () => html }));

describe("AppList data mode", () => {
	it("renders title as h1, auto count, actions and the first page of rows", async () => {
		const screen = await render(Harness);
		await expect.element(screen.getByRole("heading", { level: 1, name: "Users" })).toBeVisible();
		await expect.element(screen.getByText("5 of 5", { exact: true })).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "New" })).toBeVisible();
		const items = screen.getByRole("listitem");
		await expect.element(items.first()).toHaveTextContent("Ana");
		expect(items.elements()).toHaveLength(3);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("search narrows the rows", async () => {
		const screen = await render(Harness);
		await userEvent.fill(screen.getByPlaceholder("Search…"), "bru");
		expect(screen.getByRole("listitem").elements()).toHaveLength(1);
		await expect.element(screen.getByRole("listitem")).toHaveTextContent("Bruno");
		// searchKeys={["name"]}: a role is not searched.
		await userEvent.fill(screen.getByPlaceholder("Search…"), "admin");
		await expect.poll(() => screen.getByRole("listitem").elements()).toHaveLength(0);
	});

	// No searchKeys: every string and number field is searched, a boolean is not (#1284).
	// "Usuário" is accented on purpose: the default fields fold accents too.
	it("searches string and number fields by default", async () => {
		const data = [
			{ id: 1, name: "Ana", role: "Admin", code: 1042, active: true },
			{ id: 2, name: "Bruno", role: "Usuário", code: 2077, active: true },
			{ id: 3, name: "Carla", role: "Admin", code: 3051, active: false },
		];
		const screen = await render(Harness, { data, perPage: 10, allFields: true });
		const field = screen.getByPlaceholder("Search…");
		const shown = () =>
			screen
				.getByRole("listitem")
				.elements()
				.map((li) => li.textContent);
		await userEvent.fill(field, "admin");
		await expect.poll(shown).toEqual(["Ana", "Carla"]);
		await userEvent.fill(field, "usuario");
		await expect.poll(shown).toEqual(["Bruno"]);
		await userEvent.fill(field, "2077");
		await expect.poll(shown).toEqual(["Bruno"]);
		await userEvent.fill(field, "true");
		await expect.poll(shown).toEqual([]);
	});

	// Accented names are deliberate: the subject is accent-insensitive search (#1279).
	it("search ignores accents and case", async () => {
		const data = [
			{ id: 1, name: "João", role: "User" },
			{ id: 2, name: "joão", role: "User" },
			{ id: 3, name: "Ana", role: "Admin" },
			{ id: 4, name: "Ação", role: "User" },
			{ id: 5, name: "Acao", role: "User" },
		];
		const screen = await render(Harness, { data, perPage: 10 });
		const field = screen.getByPlaceholder("Search…");
		const shown = () =>
			screen
				.getByRole("listitem")
				.elements()
				.map((li) => li.textContent);
		await userEvent.fill(field, "joao");
		await expect.poll(shown).toEqual(["João", "joão"]);
		await userEvent.fill(field, "JOÃO");
		await expect.poll(shown).toEqual(["João", "joão"]);
		await userEvent.fill(field, "acao");
		await expect.poll(shown).toEqual(["Ação", "Acao"]);
		await userEvent.fill(field, "ação");
		await expect.poll(shown).toEqual(["Ação", "Acao"]);
	});

	it("shows the empty state when nothing matches", async () => {
		const screen = await render(Harness, { withEmpty: true });
		await userEvent.fill(screen.getByPlaceholder("Search…"), "zzz");
		await expect.element(screen.getByText("Nothing here")).toBeVisible();
		expect(screen.getByRole("listitem").elements()).toHaveLength(0);
	});

	it("falls back to the default empty message", async () => {
		const screen = await render(AppList, {
			data: [{ id: 1, name: "Ana" }],
			searchKeys: ["name"],
		});
		await userEvent.fill(screen.getByPlaceholder("Search…"), "zzz");
		await expect.element(screen.getByText("No results.")).toBeVisible();
	});

	it("filters snippet receives the list ctx, and Clear resets it", async () => {
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Admins only" }).click();
		expect(screen.getByRole("listitem").elements()).toHaveLength(2);
		await screen.getByRole("button", { name: "Clear" }).click();
		expect(screen.getByRole("listitem").elements()).toHaveLength(3);
		expect(screen.getByRole("button", { name: "Clear" }).elements()).toHaveLength(0);
	});

	it("paginates with the footer pagination", async () => {
		const screen = await render(Harness);
		await expect.element(screen.getByText("1–3 of 5")).toBeVisible();
		await screen.getByRole("button", { name: "Page 2" }).click();
		await expect.element(screen.getByText("4–5 of 5")).toBeVisible();
		await expect.element(screen.getByRole("listitem").first()).toHaveTextContent("Diego");
	});
});

describe("AppList manual mode", () => {
	it("renders description, toolbar, children and footer snippets", async () => {
		const screen = await render(AppList, {
			title: "Orders",
			description: "24 of 240",
			toolbar: snip("<button type='button'>Export</button>"),
			children: snip("<p>Table</p>"),
			footer: snip("<span>Footer</span>"),
		});
		await expect.element(screen.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();
		await expect.element(screen.getByText("24 of 240")).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Export" })).toBeVisible();
		await expect.element(screen.getByText("Table")).toBeVisible();
		await expect.element(screen.getByText("Footer")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("renders no heading or header without title/description/actions", async () => {
		const screen = await render(AppList, { children: snip("<p>Content only</p>") });
		expect(screen.getByRole("heading").elements()).toHaveLength(0);
		await expect.element(screen.getByText("Content only")).toBeVisible();
	});

	it("applies maxWidth as a CSS variable", async () => {
		const screen = await render(AppList, { title: "X", maxWidth: "640px" });
		const root = screen.container.querySelector(".ca-app-list") as HTMLElement;
		expect(root.style.getPropertyValue("--al-max")).toBe("640px");
	});
});

describe("AppList row properties (#1041)", () => {
	it("children gets visible(key): all on without properties, the set when given", async () => {
		const a = await render(Harness, { showRole: true });
		expect(document.querySelectorAll("[data-prop=role]")).toHaveLength(3);
		a.unmount();
		await render(Harness, { showRole: true, properties: { role: false } });
		expect(document.querySelectorAll("[data-prop=role]")).toHaveLength(0);
		expect(document.querySelectorAll("[aria-label=Results] li")).toHaveLength(3);
	});
});
