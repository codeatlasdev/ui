import { Bell } from "@lucide/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { VIEWPORTS } from "../../../../tests/viewports";
import { toast } from "../../stores/toast.svelte.js";
import Toaster from "./Toaster.svelte";
import Harness from "./ToasterRich.test.svelte";

afterEach(() => {
	vi.useRealTimers();
	for (const t of [...toast.items]) toast.remove(t.id);
});

const regions = () => [...document.querySelectorAll<HTMLElement>(".ca-toaster")];

describe("Toaster rich toasts (#671)", () => {
	it("position puts the default stack in that corner", async () => {
		await render(Toaster, { position: "top-center" });
		expect(regions()[0]?.classList.contains("ca-toaster--top-center")).toBe(true);
		const box = regions()[0]?.getBoundingClientRect();
		expect(box?.top).toBeLessThan(40);
	});

	it("a toast with its own position opens a second, named stack", async () => {
		const screen = await render(Toaster, {});
		toast.show("Corner", { position: "bottom-left", duration: 0 });
		toast.show("Default", { duration: 0 });
		await expect.poll(() => regions().length).toBe(2);
		const left = regions().find((r) => r.classList.contains("ca-toaster--bottom-left"));
		expect(left?.textContent).toContain("Corner");
		expect(left?.getAttribute("aria-label")).toBe("Notifications, bottom left");
		expect(regions()[0]?.textContent).toContain("Default");
		expect(screen.container.querySelectorAll('[aria-label="Notifications"]')).toHaveLength(1);
	});

	it("an empty second stack goes away with its last toast", async () => {
		await render(Toaster, {});
		const id = toast.show("Corner", { position: "top-right", duration: 0 });
		await expect.poll(() => regions().length).toBe(2);
		toast.remove(id);
		await expect.poll(() => regions().length).toBe(1);
	});

	it("max limits the stack, and leaving restores the default", async () => {
		const screen = await render(Toaster, { max: 2 });
		for (const m of ["a", "b", "c"]) toast.show(m, { duration: 0 });
		await expect.poll(() => toast.items.map((t) => t.message)).toEqual(["b", "c"]);
		await screen.unmount();
		await render(Toaster, {});
		for (const m of ["x", "y", "z", "w"]) toast.show(m, { duration: 0 });
		await expect.poll(() => toast.items).toHaveLength(3);
	});

	it("icon replaces the variant icon", async () => {
		const screen = await render(Toaster, {});
		toast.success("Bell", { icon: Bell, duration: 0 });
		await expect.element(screen.getByRole("status")).toBeVisible();
		expect(screen.container.querySelector(".ca-toast__icon.lucide-bell")).not.toBeNull();
		expect(screen.container.querySelector(".lucide-circle-check")).toBeNull();
	});

	it("renders the avatar decoratively, before the message", async () => {
		const screen = await render(Harness, {});
		(globalThis as { __rich?: { dm(): void } }).__rich?.dm();
		await expect.element(screen.getByRole("status")).toBeVisible();
		const avatar = screen.container.querySelector(".ca-toast__avatar");
		expect(avatar?.getAttribute("aria-hidden")).toBe("true");
		expect(avatar?.querySelector(".ca-avatar")).not.toBeNull();
		expect(screen.container.querySelector(".ca-toast__icon")).toBeNull();
	});

	it("the message is a button: it runs onclick and dismisses", async () => {
		const screen = await render(Harness, {});
		(globalThis as { __rich?: { dm(): void } }).__rich?.dm();
		await screen.getByRole("button", { name: /Ana: lunch\?/ }).click();
		await expect.element(screen.getByTestId("opened")).toHaveTextContent("1");
		expect(toast.items).toHaveLength(0);
	});

	it("each action runs its own handler and dismisses", async () => {
		const screen = await render(Harness, {});
		(globalThis as { __rich?: { dm(): void } }).__rich?.dm();
		await expect.element(screen.getByRole("button", { name: "Mute" })).toBeVisible();
		await screen.getByRole("button", { name: "Reply" }).click();
		await expect.element(screen.getByTestId("replied")).toHaveTextContent("1");
		expect(toast.items).toHaveLength(0);
	});

	it("dismissible false has no close button and Escape keeps it", async () => {
		const screen = await render(Toaster, {});
		toast.show("Reconnecting…", {
			sticky: true,
			dismissible: false,
			action: { label: "Retry", onClick: () => {} },
		});
		await expect.element(screen.getByRole("button", { name: "Retry" })).toBeVisible();
		expect(screen.getByRole("button", { name: "Dismiss" }).elements()).toHaveLength(0);
		await userEvent.tab();
		await userEvent.keyboard("{Escape}");
		expect(toast.items).toHaveLength(1);
	});

	it("a pending promise shows a spinner, then the result in place", async () => {
		const screen = await render(Toaster, {});
		let done!: () => void;
		const p = new Promise<void>((r) => (done = r));
		toast.promise(p, { loading: "Uploading…", success: "Uploaded", error: "Failed" });
		await expect.element(screen.getByRole("status")).toMatchTextContent("Uploading…");
		expect(screen.container.querySelector(".ca-toast .ca-spinner")).not.toBeNull();
		done();
		await expect.element(screen.getByRole("status")).toMatchTextContent("Uploaded");
		expect(screen.container.querySelector(".ca-spinner")).toBeNull();
		expect(screen.container.querySelectorAll(".ca-toast")).toHaveLength(1);
	});

	it("a sticky toast stays after the timers run", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout"] });
		const screen = await render(Toaster, {});
		toast.show("Call from Ana", { sticky: true });
		vi.advanceTimersByTime(120_000);
		await expect.element(screen.getByRole("status")).toBeVisible();
	});

	it.each([
		["bottom-right", VIEWPORTS.mobile],
		["top-left", [1280, 800] as const],
	] as const)("a rich toast at %s passes axe", async (position, [w, h]) => {
		await page.viewport(w, h);
		const screen = await render(Harness, { position });
		(globalThis as { __rich?: { dm(): void } }).__rich?.dm();
		toast.promise(new Promise(() => {}), { loading: "Syncing", success: "ok", error: "no" });
		toast.show("Offline", { icon: Bell, variant: "warning", position: "top-center", duration: 0 });
		await expect.element(screen.getByRole("button", { name: "Reply" })).toBeVisible();
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});
