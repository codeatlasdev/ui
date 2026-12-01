import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { setLocale } from "../../i18n/index.js";
import AvailabilityBar from "./AvailabilityBar.svelte";

afterEach(() => setLocale("en"));

const t = (h: number) => Date.UTC(2026, 0, 1, h);
const intervals = [
	{ from: t(0), to: t(16), status: "up" as const },
	{ from: t(16), to: t(18), status: "down" as const },
	{ from: t(20), to: t(24), status: "degraded" as const },
];
const props = { intervals, from: t(0), to: t(24), label: "API, last 24 hours" };

describe("AvailabilityBar (#1462)", () => {
	it("is one image whose name says the share of each status", async () => {
		const screen = await render(AvailabilityBar, props);
		await expect
			.element(
				screen.getByRole("img", {
					name: "API, last 24 hours: Available 66.7%, Degraded 16.7%, Unavailable 8.3%, No data 8.3%",
				})
			)
			.toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("draws one segment per stretch, the hole as no data and never as available", async () => {
		const screen = await render(AvailabilityBar, props);
		const segs = [...screen.container.querySelectorAll<HTMLElement>(".ca-availability__seg")];
		expect(segs.map((s) => s.dataset.status)).toEqual(["up", "down", "gap", "degraded"]);
		expect(
			segs.map((s) =>
				Math.round((s.getBoundingClientRect().width / segs[0].getBoundingClientRect().width) * 16)
			)
		).toEqual([16, 2, 2, 4]);
	});

	it("down is striped and no data is outlined, so colour is not the only signal", async () => {
		const screen = await render(AvailabilityBar, props);
		const style = (status: string) =>
			getComputedStyle(screen.container.querySelector(`[data-status="${status}"]`) as HTMLElement);
		expect(style("down").backgroundImage).toContain("repeating-linear-gradient");
		expect(style("gap").boxShadow).not.toBe("none");
		expect(style("gap").backgroundColor).toBe("rgba(0, 0, 0, 0)");
	});

	it("reads in pt-BR", async () => {
		setLocale("pt-BR");
		const screen = await render(AvailabilityBar, { ...props, label: undefined });
		await expect
			.element(
				screen.getByRole("img", {
					name: "Disponibilidade: Disponível 66,7%, Degradado 16,7%, Indisponível 8,3%, Sem dados 8,3%",
				})
			)
			.toBeVisible();
	});

	it("without intervals it says there is no data", async () => {
		const screen = await render(AvailabilityBar, { intervals: [], label: "API" });
		await expect.element(screen.getByRole("img", { name: "API: No data" })).toBeVisible();
		expect(screen.container.querySelectorAll(".ca-availability__seg")).toHaveLength(0);
	});
});
