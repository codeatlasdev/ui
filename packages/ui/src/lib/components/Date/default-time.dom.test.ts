import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { click, press, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DatePicker from "./DatePicker.svelte";

async function pickDay15(props: Record<string, unknown> = {}) {
	const onchange = mock();
	const view = render(DatePicker, {
		label: "Publish at",
		locale: "pt-BR",
		granularity: "minute",
		value: "",
		onchange,
		...props,
	} as never);
	await click(view.container.querySelector<HTMLElement>('[aria-label="Open calendar"]')!);
	const day = await until(() =>
		[...document.querySelectorAll<HTMLElement>("[data-ca-day]")].find(
			(el) => el.textContent?.trim() === "15"
		)
	);
	await click(day);
	flushSync();
	const segment = (part: string) =>
		view.container.querySelector<HTMLElement>(`[data-segment="${part}"]`)!;
	const type = async (part: string, digits: string) => {
		segment(part).focus();
		for (const d of digits) await press(segment(part), d);
	};
	return { ...view, onchange, type, last: () => onchange.mock.calls.at(-1)?.[0] as string };
}

describe("DatePicker granularity=minute, day picked in the calendar (#2830)", () => {
	it("keeps a date and time, and takes the time typed after", async () => {
		const v = await pickDay15();
		expect(v.last()).toMatch(/-15T00:00:00$/);
		await v.type("hour", "14");
		await v.type("minute", "30");
		expect(v.last()).toMatch(/-15T14:30:00$/);
	});

	it("fills defaultTime", async () => {
		const v = await pickDay15({ defaultTime: "09:00" });
		expect(v.last()).toMatch(/-15T09:00:00$/);
	});
});
