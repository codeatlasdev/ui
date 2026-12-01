import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { resetMedia, touchScreen } from "../../../../tests/media";
import { settled } from "../../../../tests/settled";
import { touchTarget } from "../../../../tests/touch-target";
import ComboboxHarness from "./ComboboxHarness.test.svelte";

const PORTAL_RULES = { rules: { region: { enabled: false } } };
const DEBOUNCE = 1;

const opt = (n: number) => ({ value: `v${n}`, label: `City ${n}` });
const many = (from: number, to: number) =>
	Array.from({ length: to - from }, (_, i) => opt(from + i));

const deferred = <T>() => Promise.withResolvers<T>();

afterEach(async () => {
	vi.useRealTimers();
	await resetMedia();
});

describe("Combobox loadOptions #720", () => {
	it("asks for options, filters on the server and shows what comes back", async () => {
		const loadOptions = vi.fn(async (q: string) =>
			[opt(1), opt(2)].filter((o) => o.label.includes(q))
		);
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: [],
			loadOptions,
			debounce: DEBOUNCE,
		});
		await screen.getByRole("button", { name: "City" }).click();
		await expect.element(screen.getByRole("option", { name: "City 2" })).toBeVisible();
		expect(loadOptions.mock.calls[0][0]).toBe("");

		await screen.getByRole("combobox", { name: "Search…" }).fill("2");
		await expect.element(screen.getByRole("option", { name: "City 1" })).not.toBeInTheDocument();
		await expect.element(screen.getByRole("option", { name: "City 2" })).toBeVisible();
		expect(loadOptions.mock.calls.at(-1)?.[0]).toBe("2");
		expect(await checkA11y(document.body, PORTAL_RULES)).toHaveNoViolations();
	});

	it("waits for the debounce and asks once for the last text typed", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const loadOptions = vi.fn(async (_q: string) => [opt(1)]);
		await render(ComboboxHarness, { label: "City", options: [], loadOptions, debounce: 300 });
		// fake-clock-action: a DOM click with no round trip, so the clock does not move while it runs
		(document.querySelector(".ca-combobox__trigger") as HTMLElement).click();
		await vi.advanceTimersByTimeAsync(0);
		const input = document.querySelector(".ca-combobox__input") as HTMLInputElement;
		expect(loadOptions).toHaveBeenCalledTimes(1);
		for (const text of ["s", "sa", "sao"]) {
			input.value = text;
			input.dispatchEvent(new Event("input", { bubbles: true }));
			await vi.advanceTimersByTimeAsync(299);
		}
		expect(loadOptions).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		expect(loadOptions).toHaveBeenCalledTimes(2);
		expect(loadOptions.mock.calls[1][0]).toBe("sao");
	});

	it("choosing a loaded option keeps its label on the trigger after the list closes", async () => {
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: [],
			loadOptions: async () => [opt(7)],
			debounce: DEBOUNCE,
		});
		await screen.getByRole("button", { name: "City" }).click();
		await screen.getByRole("option", { name: "City 7" }).click();
		await expect.element(screen.getByTestId("bound")).toHaveTextContent("v7");
		await expect.element(screen.getByRole("button", { name: "City" })).toHaveTextContent("City 7");
	});

	it("never shows the answer to a query that was replaced", async () => {
		const slow = deferred<{ value: string; label: string }[]>();
		const signals = new Map<string, AbortSignal>();
		const loadOptions = vi.fn((q: string, ctx: { signal: AbortSignal; offset: number }) => {
			signals.set(q, ctx.signal);
			return q === "" ? slow.promise : Promise.resolve([{ value: "ab", label: "Fresh" }]);
		});
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: [],
			loadOptions,
			debounce: DEBOUNCE,
		});
		await screen.getByRole("button", { name: "City" }).click();
		await screen.getByRole("combobox", { name: "Search…" }).fill("ab");
		await expect.element(screen.getByRole("option", { name: "Fresh" })).toBeVisible();
		expect(signals.get("")?.aborted).toBe(true);
		expect(signals.get("ab")?.aborted).toBe(false);
		slow.resolve([{ value: "a", label: "Stale" }]);
		await slow.promise;
		await expect.element(screen.getByRole("option", { name: "Stale" })).not.toBeInTheDocument();
		await expect.element(screen.getByRole("option", { name: "Fresh" })).toBeVisible();
	});

	it("shows loading while a request is pending and the empty text when it returns nothing", async () => {
		const pending = deferred<{ value: string; label: string }[]>();
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: [],
			emptyText: "No city",
			loadOptions: () => pending.promise,
			debounce: DEBOUNCE,
		});
		await screen.getByRole("button", { name: "City" }).click();
		await expect.element(screen.getByText("Loading…")).toBeVisible();
		await expect.element(screen.getByRole("listbox")).toHaveAttribute("aria-busy", "true");
		expect(await checkA11y(document.body, PORTAL_RULES)).toHaveNoViolations();
		pending.resolve([]);
		await expect.element(screen.getByText("No city")).toBeVisible();
		await expect.element(screen.getByText("Loading…")).not.toBeInTheDocument();
	});

	it("a failed request shows an alert and Try again asks once more", async () => {
		const loadOptions = vi
			.fn<(q: string) => Promise<{ value: string; label: string }[]>>()
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValueOnce([opt(3)]);
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: [],
			loadOptions,
			debounce: DEBOUNCE,
		});
		await screen.getByRole("button", { name: "City" }).click();
		await expect.element(screen.getByRole("alert")).toBeVisible();
		await expect.element(screen.getByText("Could not load the options")).toBeVisible();
		expect(await checkA11y(document.body, PORTAL_RULES)).toHaveNoViolations();
		await screen.getByRole("button", { name: "Try again" }).click();
		await expect.element(screen.getByRole("option", { name: "City 3" })).toBeVisible();
		await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
		expect(loadOptions).toHaveBeenCalledTimes(2);
	});

	it("asks nothing under minChars and says how many characters are needed", async () => {
		const loadOptions = vi.fn(async () => [opt(1)]);
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: [],
			loadOptions,
			minChars: 2,
			debounce: DEBOUNCE,
		});
		await screen.getByRole("button", { name: "City" }).click();
		expect(loadOptions).not.toHaveBeenCalled();
		await expect.element(screen.getByText("Type at least 2 characters")).toBeVisible();
		await screen.getByRole("combobox", { name: "Search…" }).fill("ci");
		await expect.element(screen.getByRole("option", { name: "City 1" })).toBeVisible();
		expect(loadOptions).toHaveBeenCalledTimes(1);
	});

	it("shows Showing 50 of 250 and loads the next page on scroll", async () => {
		const loadOptions = vi.fn(async (_q: string, ctx: { offset: number }) => ({
			options: many(ctx.offset, Math.min(ctx.offset + 50, 250)),
			total: 250,
		}));
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: [],
			loadOptions,
			debounce: DEBOUNCE,
		});
		await screen.getByRole("button", { name: "City" }).click();
		await expect.element(screen.getByText("Showing 50 of 250")).toBeVisible();
		expect(loadOptions).toHaveBeenCalledTimes(1);

		const viewport = screen.getByRole("listbox").element() as HTMLElement;
		viewport.scrollTop = viewport.scrollHeight;
		await expect.element(screen.getByText("Showing 100 of 250")).toBeVisible();
		expect(loadOptions.mock.calls[1][1].offset).toBe(50);
		expect(await checkA11y(document.body, PORTAL_RULES)).toHaveNoViolations();
	});

	it("arrowing to the last loaded option loads the next page", async () => {
		const loadOptions = vi.fn(async (_q: string, ctx: { offset: number }) => ({
			options: many(ctx.offset, Math.min(ctx.offset + 5, 12)),
			total: 12,
		}));
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: [],
			loadOptions,
			debounce: DEBOUNCE,
		});
		await screen.getByRole("button", { name: "City" }).click();
		await expect.element(screen.getByText("Showing 5 of 12")).toBeVisible();
		await userEvent.keyboard("{End}");
		await expect.element(screen.getByText("Showing 10 of 12")).toBeVisible();
	});
});

describe("Combobox virtualize #720", () => {
	it("renders only the rows in view out of 5000 and reaches the last by End", async () => {
		const options = many(0, 5000);
		const screen = await render(ComboboxHarness, { label: "City", options, virtualize: true });
		await screen.getByRole("button", { name: "City" }).click();
		await expect.element(screen.getByRole("option", { name: "City 0" })).toBeVisible();
		const rendered = () => document.querySelectorAll('[role="option"]').length;
		expect(rendered()).toBeLessThan(60);
		const first = document.querySelector('[role="option"]') as HTMLElement;
		expect(first.getAttribute("aria-setsize")).toBe("5000");
		expect(first.getAttribute("aria-posinset")).toBe("1");

		await userEvent.keyboard("{End}");
		await expect.element(screen.getByRole("option", { name: "City 4999" })).toBeVisible();
		expect(rendered()).toBeLessThan(60);
		await userEvent.keyboard("{Enter}");
		await expect.element(screen.getByTestId("bound")).toHaveTextContent("v4999");
	});

	it("filtering narrows the virtual list and axe passes", async () => {
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: many(0, 3000),
			virtualize: true,
		});
		await screen.getByRole("button", { name: "City" }).click();
		await screen.getByRole("combobox", { name: "Search…" }).fill("City 2999");
		await expect.element(screen.getByRole("option", { name: "City 2999" })).toBeVisible();
		expect(document.querySelectorAll('[role="option"]').length).toBe(1);
		await settled();
		expect(await checkA11y(document.body, PORTAL_RULES)).toHaveNoViolations();
	});
});

describe("Combobox sheet #720", () => {
	it("a phone opens the list in a Sheet with 44px rows and the field focused", async () => {
		await touchScreen();
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: many(0, 20),
			sheet: "coarse",
		});
		await screen.getByRole("button", { name: "City" }).click();
		const dialog = screen.getByRole("dialog");
		await expect.element(dialog).toBeVisible();
		await expect.element(dialog.getByRole("listbox")).toBeVisible();
		await expect
			.poll(() => (document.activeElement as HTMLElement)?.className)
			.toContain("ca-combobox__input");
		const row = dialog
			.getByRole("option", { name: "City 1", exact: true })
			.element() as HTMLElement;
		expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(touchTarget());
		await settled();
		expect(await checkA11y(document.body, PORTAL_RULES)).toHaveNoViolations();

		await dialog.getByRole("option", { name: "City 3", exact: true }).click();
		await expect.element(screen.getByTestId("bound")).toHaveTextContent("v3");
		await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
	});

	it("a desktop pointer keeps the popover", async () => {
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: many(0, 5),
			sheet: "coarse",
		});
		await screen.getByRole("button", { name: "City" }).click();
		await expect.element(screen.getByRole("listbox")).toBeVisible();
		await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
	});
});

describe("Combobox search field #720", () => {
	it("Escape clears the typed text first and closes only when the field is empty", async () => {
		const screen = await render(ComboboxHarness, { label: "City", options: many(0, 5) });
		await screen.getByRole("button", { name: "City" }).click();
		const search = screen.getByRole("combobox", { name: "Search…" });
		await search.fill("City 3");
		await userEvent.keyboard("{Escape}");
		await expect.element(search).toHaveValue("");
		await expect.element(screen.getByRole("listbox")).toBeVisible();
		await userEvent.keyboard("{Escape}");
		await expect.element(screen.getByRole("listbox")).not.toBeInTheDocument();
	});

	it("creatable keeps the free text as a new value when the list is left", async () => {
		const oncreate = vi.fn();
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: many(0, 3),
			creatable: true,
			oncreate,
		});
		await screen.getByRole("button", { name: "City" }).click();
		await screen.getByRole("combobox", { name: "Search…" }).fill("Atlantis");
		await userEvent.keyboard("{Tab}");
		expect(oncreate).toHaveBeenCalledWith("Atlantis");
		await expect.element(screen.getByTestId("bound")).toHaveTextContent("Atlantis");
	});

	it("creatable throws the text away on Escape", async () => {
		const oncreate = vi.fn();
		const screen = await render(ComboboxHarness, {
			label: "City",
			options: many(0, 3),
			creatable: true,
			oncreate,
		});
		await screen.getByRole("button", { name: "City" }).click();
		await screen.getByRole("combobox", { name: "Search…" }).fill("Atlantis");
		await userEvent.keyboard("{Escape}{Escape}");
		expect(oncreate).not.toHaveBeenCalled();
		await expect.element(screen.getByTestId("bound")).toHaveTextContent("");
	});
});
