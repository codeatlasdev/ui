import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { setLocale } from "../i18n/index.js";
import ConnectionStatus from "./ConnectionStatus.svelte";
import type { Outbox } from "./outbox.svelte.js";

afterEach(() => setLocale("en"));

/** What the banner reads from an outbox. */
const outbox = (pending: number, syncing: boolean) =>
	({ pending, syncing }) as unknown as Outbox<unknown>;

describe("ConnectionStatus (#1117)", () => {
	it("shows nothing while the connection is live", async () => {
		const screen = await render(ConnectionStatus, { status: "live" });
		expect(screen.container.querySelector(".ca-connection-status")).toBeNull();
	});

	it("offline shows the banner the moment the browser says so", async () => {
		const screen = await render(ConnectionStatus, {});
		expect(screen.container.querySelector(".ca-connection-status")).toBeNull();
		dispatchEvent(new Event("offline"));
		await expect.element(screen.getByText("You are offline")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		dispatchEvent(new Event("online"));
		await expect.poll(() => screen.container.querySelector(".ca-connection-status")).toBeNull();
	});

	it("offline with a queue says how many changes will be sent", async () => {
		const screen = await render(ConnectionStatus, { status: "offline", outbox: outbox(2, false) });
		await expect.element(screen.getByText(/2 changes will be sent/)).toBeVisible();
		await screen.rerender({ status: "offline", outbox: outbox(1, false) });
		await expect.element(screen.getByText(/1 change will be sent/)).toBeVisible();
	});

	it("shows syncing while the queue empties, and nothing once it is empty", async () => {
		const screen = await render(ConnectionStatus, { status: "live", outbox: outbox(3, true) });
		await expect.element(screen.getByText("Syncing 3 changes…")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await screen.rerender({ status: "live", outbox: outbox(0, false) });
		expect(screen.container.querySelector(".ca-connection-status")).toBeNull();
	});

	it("reconnecting shows its own message", async () => {
		const screen = await render(ConnectionStatus, { status: "reconnecting" });
		await expect.element(screen.getByText("Reconnecting…")).toBeVisible();
	});

	it("speaks pt-BR", async () => {
		setLocale("pt-BR");
		const screen = await render(ConnectionStatus, { status: "offline" });
		await expect.element(screen.getByText("Você está sem conexão")).toBeVisible();
	});
});
