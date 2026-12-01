import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { soundBus } from "../../utils/sound-bus.js";
import Harness from "./NotificationCenterHarness.test.svelte";

// #1162: an inbox with tabs, mark all, archive and a sound cue that waits for a gesture.
type Center = { add(title?: string): void; calls(): string[] };
const center = () => (globalThis as { __nc?: Center }).__nc as Center;
const trigger = (name: string | RegExp) => page.getByRole("button", { name });

afterEach(() => {
	vi.useRealTimers();
});

describe("NotificationCenter sound cue (#1162)", () => {
	// First on purpose: the gesture registers once per page, so no earlier test may press anything.
	it("stays silent until the user has made a gesture", async () => {
		const cues: string[] = [];
		const off = soundBus.listen((c) => cues.push(c));
		await render(Harness, { sound: true });
		center().add("Before any gesture");
		await settled();
		expect(cues).toEqual([]);
		await userEvent.click(page.getByRole("button", { name: /unread notifications/ }));
		await expect.element(page.getByRole("dialog")).toBeVisible();
		center().add("After a click");
		await expect.poll(() => cues).toEqual(["notify"]);
		off();
	});

	it("plays nothing when sound is off, and a cue name replaces notify", async () => {
		const cues: string[] = [];
		const off = soundBus.listen((c) => cues.push(c));
		const screen = await render(Harness, {});
		center().add("Quiet");
		await settled();
		expect(cues).toEqual([]);
		await screen.unmount();
		await render(Harness, { sound: "success" });
		await userEvent.click(page.getByRole("button", { name: /notifications/i }));
		center().add("Loud");
		await expect.poll(() => cues).toEqual(["success"]);
		off();
	});
});

describe("NotificationCenter (#1162)", () => {
	it("opens as a popover on desktop with the unread count on the trigger", async () => {
		await page.viewport(1280, 800);
		await render(Harness, {});
		await expect.element(trigger("2 unread notifications")).toBeVisible();
		await trigger("2 unread notifications").click();
		await expect.element(page.getByRole("dialog")).toBeVisible();
		expect(document.querySelector(".ca-popover-content")).not.toBeNull();
		expect(document.querySelector("dialog.ca-sheet")).toBeNull();
	});

	it("opens as a bottom sheet at 390 x 844", async () => {
		await page.viewport(390, 844);
		await render(Harness, {});
		await trigger("2 unread notifications").click();
		const sheet = page.getByRole("dialog", { name: "Notifications" });
		await expect.element(sheet).toBeVisible();
		await settled();
		const box = sheet.element().getBoundingClientRect();
		expect(Math.round(box.width)).toBe(window.innerWidth);
		expect(Math.round(box.bottom)).toBe(window.innerHeight);
		expect(document.querySelector(".ca-popover-content")).toBeNull();
	});

	it("tabs filter the list: all, unread and archived", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { open: true });
		const list = () =>
			[...document.querySelectorAll(".ca-notif-center__title")].map((e) => e.textContent);
		await expect.poll(list).toEqual(["Ana replied", "Build passed", "Weekly digest"]);
		await page.getByRole("tab", { name: /^Unread/ }).click();
		await expect.poll(list).toEqual(["Ana replied", "Build passed"]);
		await page.getByRole("tab", { name: /^Archived/ }).click();
		await expect.poll(list).toEqual(["Old invite"]);
		await page.getByRole("tab", { name: /^All/ }).click();
		await expect.poll(list).toEqual(["Ana replied", "Build passed", "Weekly digest"]);
	});

	it("filter is bindable and the tab counts follow the data", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { open: true, filter: "unread" });
		await expect
			.element(page.getByRole("tab", { name: "Unread (2)" }))
			.toHaveAttribute("aria-selected", "true");
		await expect.element(page.getByRole("tab", { name: "Archived (1)" })).toBeVisible();
	});

	it("mark all read zeroes the counter without a reload", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { open: true });
		await expect.element(trigger("2 unread notifications")).toBeVisible();
		await page.getByRole("button", { name: "Mark all read" }).click();
		expect(center().calls()).toEqual(["markall"]);
		await expect.element(trigger("Notifications")).toBeVisible();
		expect(page.getByRole("button", { name: "Mark all read" }).elements()).toHaveLength(0);
		await expect.element(page.getByRole("tab", { name: "Unread (0)" })).toBeVisible();
	});

	it("archive moves a row to the Archived tab and reports its id", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { open: true });
		await page.getByRole("button", { name: "Archive Weekly digest" }).click();
		expect(center().calls()).toEqual(["archive:c"]);
		await expect.element(page.getByText("Weekly digest")).not.toBeInTheDocument();
		await page.getByRole("tab", { name: /^Archived/ }).click();
		await expect.element(page.getByText("Weekly digest")).toBeVisible();
		expect(page.getByRole("button", { name: /^Archive / }).elements()).toHaveLength(0);
	});

	it("a row marks itself read when pressed, and a link row keeps its href", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { open: true });
		await page.getByRole("button", { name: /^Ana replied/ }).click();
		expect(center().calls()).toContain("read:a");
		await expect
			.element(page.getByRole("link", { name: /Build passed/ }))
			.toHaveAttribute("href", "#build");
	});

	it("shows the settings slot and a per-tab empty state", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { open: true, empty: true });
		await expect.element(page.getByText("No notifications")).toBeVisible();
		await expect.element(page.getByLabelText("Sound")).toBeVisible();
		await page.getByRole("tab", { name: /^Archived/ }).click();
		await expect.element(page.getByText("Nothing archived")).toBeVisible();
	});

	it("Escape closes it and focus returns to the trigger", async () => {
		await page.viewport(1280, 800);
		await render(Harness, {});
		await trigger("2 unread notifications").click();
		await expect.element(page.getByRole("dialog")).toBeVisible();
		await userEvent.keyboard("{Escape}");
		await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
		await expect
			.poll(() => document.activeElement)
			.toBe(trigger("2 unread notifications").element());
	});

	it.each([
		["desktop", [1280, 800] as const, {}],
		["mobile", [390, 844] as const, {}],
		["empty", [1280, 800] as const, { empty: true }],
	])("passes axe open, %s", async (_name, [w, h], props) => {
		await page.viewport(w, h);
		await render(Harness, { open: true, ...props });
		await expect.element(page.getByRole("dialog")).toBeVisible();
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});
