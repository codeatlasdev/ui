import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { setLocale } from "../../i18n/index.js";
import QuietHoursField from "./QuietHoursField.svelte";

afterEach(() => setLocale("en"));

const night = { start: "22:00", end: "06:00", crossesMidnight: true };
const hour = (screen: Awaited<ReturnType<typeof render>>, name: string) =>
	screen.getByRole("group", { name }).getByRole("spinbutton").first();
const shown = (screen: Awaited<ReturnType<typeof render>>, name: string) =>
	hour(screen, name).element().textContent;

describe("QuietHoursField (#1161)", () => {
	it("22:00 to 07:00 is saved as a range that crosses midnight", async () => {
		const onchange = vi.fn();
		const screen = await render(QuietHoursField, { value: night, onchange });
		await hour(screen, "Until").click();
		await userEvent.keyboard("{ArrowUp}");
		expect(onchange).toHaveBeenLastCalledWith({
			start: "22:00",
			end: "07:00",
			crossesMidnight: true,
		});
		expect(screen.getByRole("alert").elements()).toHaveLength(0);
		await expect.element(screen.getByText("Ends the next day")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a range that starts and ends together is refused, not saved", async () => {
		const onchange = vi.fn();
		const screen = await render(QuietHoursField, {
			value: { start: "06:00", end: "07:00", crossesMidnight: false },
			onchange,
		});
		await hour(screen, "From").click();
		await userEvent.keyboard("{ArrowUp}");
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Start and end must differ");
		expect(onchange).not.toHaveBeenCalled();
	});

	it("a new value from the server does not erase the field being edited", async () => {
		const onchange = vi.fn();
		const screen = await render(QuietHoursField, { value: { ...night, end: "07:00" }, onchange });
		await hour(screen, "Until").click();
		await userEvent.keyboard("{ArrowUp}");
		expect(shown(screen, "Until")).toBe("08");
		// The server answers while the field still has focus: the other field follows, this one keeps the edit.
		await screen.rerender({
			value: { start: "21:00", end: "07:00", crossesMidnight: true },
			onchange,
		});
		expect(shown(screen, "From")).toBe("21");
		expect(shown(screen, "Until")).toBe("08");
		// The edit is what the next save carries, not the server's older end.
		await hour(screen, "From").click();
		await userEvent.keyboard("{ArrowUp}");
		expect(onchange).toHaveBeenLastCalledWith({
			start: "22:00",
			end: "08:00",
			crossesMidnight: true,
		});
		// Once focus is gone the next value from the server applies.
		await userEvent.click(document.body);
		await screen.rerender({
			value: { start: "21:00", end: "05:00", crossesMidnight: true },
			onchange,
		});
		expect(shown(screen, "Until")).toBe("05");
	});

	it("the switch turns the range off and the fields stop", async () => {
		const onchange = vi.fn();
		const screen = await render(QuietHoursField, { value: night, onchange });
		await screen.getByRole("switch", { name: "Quiet hours" }).click();
		expect(onchange).toHaveBeenLastCalledWith(null);
		await expect.element(hour(screen, "From")).toHaveAttribute("aria-disabled", "true");
		await screen.getByRole("switch", { name: "Quiet hours" }).click();
		expect(onchange).toHaveBeenLastCalledWith(night);
	});

	it("reads in pt-BR", async () => {
		setLocale("pt-BR");
		const screen = await render(QuietHoursField, { value: night });
		await expect.element(screen.getByRole("group", { name: "De" })).toBeVisible();
		await expect.element(screen.getByRole("group", { name: "Até" })).toBeVisible();
		await expect.element(screen.getByText("Termina no dia seguinte")).toBeVisible();
	});
});
