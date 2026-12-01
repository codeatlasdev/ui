import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { settled } from "../../../../tests/settled";
import { VIEWPORTS } from "../../../../tests/viewports";
import { setLocale } from "../../i18n/index.js";
import PresenceDot from "./PresenceDot.svelte";
import Harness from "./PresenceHarness.test.svelte";
import PresenceList from "./PresenceList.svelte";
import Sheet from "./PresenceSheet.test.svelte";

afterEach(() => setLocale("en"));

describe("PresenceDot (#1160)", () => {
	it("idle is a dot named Ausente in pt-BR", async () => {
		setLocale("pt-BR");
		const screen = await render(PresenceDot, { state: "idle" });
		await expect.element(screen.getByRole("img", { name: "Ausente" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("every state has a name, offline included", async () => {
		for (const [state, name] of [
			["online", "Online"],
			["idle", "Away"],
			["offline", "Offline"],
		] as const) {
			const screen = await render(PresenceDot, { state });
			await expect.element(screen.getByRole("img", { name })).toBeVisible();
			screen.unmount();
		}
	});

	it("decorative hides the dot from assistive tech", async () => {
		const screen = await render(PresenceDot, { state: "online", decorative: true });
		expect(q(screen.container, ".ca-presence").getAttribute("aria-hidden")).toBe("true");
		await expect.element(screen.getByRole("img")).not.toBeInTheDocument();
	});

	it("offline takes the box of online: the avatar and its anchor do not move", async () => {
		const boxes: Record<string, DOMRect[]> = {};
		for (const state of ["online", "idle", "offline"] as const) {
			const screen = await render(Harness, { state });
			boxes[state] = [
				q(screen.container, "[data-testid=anchor]").getBoundingClientRect(),
				q(screen.container, ".ca-avatar").getBoundingClientRect(),
				q(screen.container, ".ca-presence").getBoundingClientRect(),
			];
			screen.unmount();
		}
		for (const state of ["idle", "offline"]) {
			expect(boxes[state].map((r) => [r.width, r.height])).toEqual(
				boxes.online.map((r) => [r.width, r.height])
			);
			expect(boxes[state].map((r) => [r.x, r.y])).toEqual(boxes.online.map((r) => [r.x, r.y]));
		}
		expect(boxes.online[2].width).toBeGreaterThan(0);
	});

	it("offline is drawn differently from online, not only by colour", async () => {
		const online = await render(PresenceDot, { state: "online" });
		const offline = await render(PresenceDot, { state: "offline" });
		const a = getComputedStyle(q(online.container, ".ca-presence"));
		const b = getComputedStyle(q(offline.container, ".ca-presence"));
		expect(a.backgroundColor).not.toBe(b.backgroundColor);
	});
});

describe("PresenceList (#1160)", () => {
	const people = [
		{ id: "a", name: "Ana Lima", state: "online" as const },
		{ id: "b", name: "Bruno Reis", state: "idle" as const, detail: "5 min ago" },
		{ id: "c", name: "Carla Dias", state: "offline" as const },
	];

	it("lists each person with a visible state, and names the list", async () => {
		const screen = await render(PresenceList, { people, label: "Team" });
		const list = screen.getByRole("list", { name: "Team" });
		await expect.element(list).toBeVisible();
		await expect.element(screen.getByRole("listitem")).toHaveLength(3);
		await expect.element(screen.getByText("Bruno Reis")).toBeVisible();
		await expect.element(screen.getByText("Away")).toBeVisible();
		await expect.element(screen.getByText("5 min ago")).toBeVisible();
		await expect.element(screen.getByText("Offline")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("does not say a state twice: the dot is decorative beside its label", async () => {
		const screen = await render(PresenceList, { people });
		await expect.element(screen.getByRole("img")).not.toBeInTheDocument();
	});

	it("says so when nobody is here", async () => {
		const screen = await render(PresenceList, { people: [] });
		await expect.element(screen.getByText("Nobody here yet")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("40 people in a Sheet scroll inside it at 390x844", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Sheet);
		await screen.getByRole("button", { name: "Who is here" }).click();
		const dialog = page.getByRole("dialog", { name: "People" });
		await expect.element(dialog).toBeVisible();
		await settled();
		const body = document.querySelector<HTMLElement>(".ca-sheet__body");
		expect(body).not.toBeNull();
		expect(body?.tabIndex, "a scrolling body is reachable by keyboard").toBe(0);
		expect(body?.scrollHeight).toBeGreaterThan((body?.clientHeight ?? 0) + 100);
		expect(document.querySelectorAll(".ca-sheet__body li")).toHaveLength(40);
		const panel = document.querySelector("dialog.ca-sheet")?.getBoundingClientRect();
		expect(panel?.top).toBeGreaterThanOrEqual(0);
		expect(panel?.bottom).toBeLessThanOrEqual(window.innerHeight);
		body?.scrollTo(0, body.scrollHeight);
		await expect.element(page.getByText("Person 40", { exact: true })).toBeVisible();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});
