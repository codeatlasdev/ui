import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { checkA11y, press, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../i18n/state.svelte.js";
import MatrixGrid from "./MatrixGrid.svelte";

const base = {
	label: "Daily goal",
	rows: ["Ana", "Bo"],
	columns: ["01", "02"],
	cell: (r: number, c: number) =>
		r === 1 && c === 1 ? null : { tone: "success" as const, tip: `${r}:${c}`, text: `${r + c}` },
};

describe("MatrixGrid", () => {
	it("is a table with row and column headers and a footer", async () => {
		const { container } = render(MatrixGrid, {
			...base,
			footer: { label: "Average", values: ["1", "2"] },
		});
		expect(
			[...container.querySelectorAll("th[scope=col]")].map((e) => e.textContent?.trim())
		).toEqual(["Daily goal", "01", "02"]);
		expect(
			[...container.querySelectorAll("th[scope=row]")].map((e) => e.textContent?.trim())
		).toEqual(["Ana", "Bo", "Average"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("says the name of a tone with no text and no legend, in the locale", () => {
		setLocale("pt-BR");
		const { container } = render(MatrixGrid, {
			...base,
			cell: () => ({ tone: "success" as const }),
		});
		expect(container.querySelector("tbody .ca-sr-only")?.textContent).toBe("Sucesso");
		setLocale("en");
	});

	it("selects a cell, and arrows move by row and column", async () => {
		const onselect = mock();
		const screen = render(MatrixGrid, { ...base, onselect });
		const first = screen.getByRole("button", { name: "Ana, 01: 0, 0:0" });
		expect(first.tabIndex).toBe(0);
		first.focus();
		await press(first, "ArrowDown");
		expect(document.activeElement?.getAttribute("aria-label")).toBe("Bo, 01: 1, 1:0");
		await press(document.activeElement as HTMLElement, "ArrowUp");
		await press(document.activeElement as HTMLElement, "ArrowRight");
		(document.activeElement as HTMLButtonElement).click();
		expect(onselect).toHaveBeenCalledWith(0, 1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a tone without text carries an icon, and the legend names it", () => {
		const { container } = render(MatrixGrid, {
			...base,
			cell: () => ({ tone: "error" as const }),
			legend: [{ tone: "error" as const, label: "Below half" }],
		});
		expect(container.querySelector("tbody td")?.textContent).toContain("✕");

		expect(container.querySelector("tbody td .ca-sr-only")?.textContent).toBe("Below half");
		expect(container.querySelector(".ca-x-matrix-legend")?.textContent).toContain("Below half");
	});

	it("shows the tip of a read-only grid that has a legend", async () => {
		const { container } = render(MatrixGrid, {
			...base,
			legend: [{ tone: "success" as const, label: "Met" }],
		});
		container.querySelector("tbody td span")?.dispatchEvent(new PointerEvent("pointerenter"));
		await Promise.resolve();
		flushSync();
		expect(container.querySelector(".ca-x-matrix-detail")?.textContent).toBe("Ana, 01: 0, 0:0");
	});

	it("tells info from brand by more than colour", () => {
		const tones = ["info", "brand"] as const;
		const { container } = render(MatrixGrid, {
			...base,
			cell: (_: number, c: number) => ({ tone: tones[c] }),
		});
		const [info, brand] = [...container.querySelectorAll("tbody td [aria-hidden]")];
		expect(info.textContent).not.toBe(brand.textContent);
	});
});
