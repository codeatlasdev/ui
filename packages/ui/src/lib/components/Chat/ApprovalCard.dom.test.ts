import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ApprovalCard from "./ApprovalCard.svelte";
import { createApprovalGate } from "./approval-gate.js";

const children = createRawSnippet(() => ({ render: () => `<p data-preview>before and after</p>` }));
const button = (c: Element, name: string) => byRole(c, "button", { name, exact: true });

// #2318: a change preview, a proposal that expired, an action still running.
describe("ApprovalCard (#2318)", () => {
	it("draws its children in every state", () => {
		for (const state of ["pending", "running", "approved", "denied"]) {
			const { container } = render(ApprovalCard, { summary: "Update", state, children } as never);
			expect(container.querySelector("[data-preview]")).not.toBeNull();
		}
	});

	it("refuses a disabled approval, from the button and the gate, and says why", async () => {
		const gate = createApprovalGate();
		let approved = 0;
		let ran = 0;
		const result = gate.run("c1", () => ++ran);
		const { container } = render(ApprovalCard, {
			summary: "Update",
			approveDisabled: true,
			approveDisabledReason: "The proposal expired",
			gate,
			callId: "c1",
			onapprove: () => approved++,
		} as never);
		const approve = button(container, "Approve");
		expect(approve.getAttribute("aria-disabled")).toBe("true");
		const reason = approve.getAttribute("aria-describedby") as string;
		expect(document.getElementById(reason)?.textContent).toBe("The proposal expired");
		expect(container.querySelector(".ca-approval__reason")?.textContent).toBe(
			"The proposal expired"
		);
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(approve);
		gate.approve("c1");
		expect([approved, ran]).toEqual([0, 0]);
		await click(button(container, "Deny"));
		expect(await result).toEqual({ denied: true });
		expect(ran).toBe(0);
	});

	it("running shows progress and no decision buttons", async () => {
		const { container } = render(ApprovalCard, { summary: "Update", state: "running" } as never);
		expect(container.querySelector("button")).toBeNull();
		expect(container.textContent).toContain("Running");
		expect(container.querySelector(".ca-spinner")).not.toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
