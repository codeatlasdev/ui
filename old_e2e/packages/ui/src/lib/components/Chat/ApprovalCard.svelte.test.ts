import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { setLocale } from "../../i18n/index.js";
import ApprovalCard from "./ApprovalCard.svelte";
import { createApprovalGate } from "./approval-gate.js";

const base = {
	summary: "Send this message to Ana",
	details: [
		{ label: "To", value: "Ana Souza" },
		{ label: "Text", value: "Your order shipped" },
	],
};

afterEach(() => {
	setLocale("en");
	for (const n of document.querySelectorAll("[data-test-composer]")) n.remove();
});

describe("ApprovalCard", () => {
	it("shows what will happen and the risk", async () => {
		const screen = await render(ApprovalCard, { ...base, risk: "send" });
		await expect.element(screen.getByText("Ana Souza")).toBeVisible();
		await expect.element(screen.getByText("Your order shipped")).toBeVisible();
		await expect.element(screen.getByText("Sends to others")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("each risk level has its own words and its own icon", async () => {
		const icons = new Set<string>();
		for (const [risk, text] of [
			["read", "Reads"],
			["write", "Changes"],
			["send", "Sends to others"],
			["delete", "Deletes"],
		] as const) {
			const screen = await render(ApprovalCard, { ...base, risk });
			await expect.element(screen.getByText(text)).toBeVisible();
			icons.add(q(screen.container, ".ca-risk svg").getAttribute("class") ?? "");
			screen.unmount();
		}
		expect(icons.size).toBe(4);
	});

	it("Approve calls onapprove once, even when pressed twice", async () => {
		const onapprove = vi.fn();
		const ondeny = vi.fn();
		const screen = await render(ApprovalCard, { ...base, onapprove, ondeny });
		const btn = screen.getByRole("button", { name: "Approve" }).element() as HTMLElement;
		btn.click();
		btn.click();
		expect(onapprove).toHaveBeenCalledTimes(1);
		expect(ondeny).not.toHaveBeenCalled();
	});

	it("Deny hands the model { denied: true } and runs nothing", async () => {
		const onapprove = vi.fn();
		const ondeny = vi.fn();
		const screen = await render(ApprovalCard, { ...base, onapprove, ondeny });
		await screen.getByRole("button", { name: "Deny" }).click();
		expect(ondeny).toHaveBeenCalledExactlyOnceWith({ denied: true });
		expect(onapprove).not.toHaveBeenCalled();
	});

	it("takes focus when it appears, and gives it back when decided", async () => {
		const composer = document.createElement("textarea");
		composer.dataset.testComposer = "";
		document.body.append(composer);
		const screen = await render(ApprovalCard, { ...base, restoreFocus: () => composer });
		const card = q(screen.container, ".ca-approval");
		await vi.waitFor(() => expect(document.activeElement).toBe(card));
		await screen.getByRole("button", { name: "Approve" }).click();
		expect(document.activeElement).toBe(composer);
	});

	it("autofocus={false} leaves focus where it was", async () => {
		const screen = await render(ApprovalCard, { ...base, autofocus: false });
		expect(document.activeElement).not.toBe(q(screen.container, ".ca-approval"));
	});

	it("a decided card drops the buttons and says what was decided", async () => {
		const screen = await render(ApprovalCard, { ...base, state: "denied" });
		expect(screen.getByRole("button").elements()).toHaveLength(0);
		await expect.element(screen.getByText("Denied")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a partial failure lists the failed items and is not a success", async () => {
		const screen = await render(ApprovalCard, {
			...base,
			state: "approved",
			failed: ["Item A: no stock", "Item B: invalid"],
		});
		await expect.element(screen.getByText("Approved, but 2 items failed")).toBeVisible();
		const items = screen
			.getByRole("listitem")
			.elements()
			.map((e) => e.textContent?.trim());
		expect(items).toEqual(expect.arrayContaining(["Item A: no stock", "Item B: invalid"]));
		expect(q(screen.container, ".ca-approval").dataset.outcome).toBe("partial");
		expect(screen.container.querySelector("svg.lucide-check")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("with a gate, Approve runs the held tool and Deny resolves { denied: true }", async () => {
		const gate = createApprovalGate();
		let ran = 0;
		const ok = gate.run("a", () => ++ran);
		const screen = await render(ApprovalCard, { ...base, gate, callId: "a" });
		expect(ran).toBe(0);
		await screen.getByRole("button", { name: "Approve" }).click();
		expect(await ok).toBe(1);
		screen.unmount();
		const no = gate.run("b", () => ++ran);
		const other = await render(ApprovalCard, { ...base, gate, callId: "b" });
		await other.getByRole("button", { name: "Deny" }).click();
		expect(await no).toEqual({ denied: true });
		expect(ran).toBe(1);
	});

	it("speaks Portuguese", async () => {
		setLocale("pt-BR");
		const screen = await render(ApprovalCard, { ...base, risk: "delete" });
		await expect.element(screen.getByRole("button", { name: "Aprovar" })).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Negar" })).toBeVisible();
		await expect.element(screen.getByText("Apaga")).toBeVisible();
	});
});
