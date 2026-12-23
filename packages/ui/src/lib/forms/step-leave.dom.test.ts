import { describe, expect, it, mock } from "bun:test";
import { click, fill, render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import type { StepForm, StepFormOptions } from "./step-form.svelte.ts";
import Harness from "./step-list-hooks.test.svelte";

/** An app's proposal wizard: the client creates the proposal on the server, then items are added to it. */
function proposal(create: () => Promise<unknown>) {
	const added: string[] = [];
	const options: StepFormOptions = {
		persist: { key: "leave-proposal" },
		steps: [
			{ id: "client", label: "Client", kind: "text", onleave: create },
			{
				id: "items",
				label: "Items",
				kind: "list",
				fields: [{ id: "name", label: "Item" }],
				onadd: async (item) => void added.push(item.name!),
			},
		],
	};
	const screen = render(Harness, { options });
	const form = screen.exports.form as StepForm;
	const button = (name: string) => click(screen.getByRole("button", { name, exact: true }));
	const input = () => screen.container.querySelector<HTMLInputElement>("input")!;
	return { screen, form, button, input, added };
}

describe("a step's onleave (#2438)", () => {
	it("locks Continue while it runs, shows a rejection and stays, then goes on", async () => {
		localStorage.clear();
		let settle!: { ok: () => void; no: (e: Error) => void };
		const create = mock(() => new Promise<void>((ok, no) => (settle = { ok, no })));
		const { screen, form, button, input, added } = proposal(create);
		await fill(input(), "Acme");
		await button("Continue");
		await click(screen.getByRole("button", { name: "Continue" }));
		expect(create).toHaveBeenCalledTimes(1);
		settle.no(new Error("No server"));
		await until(() => screen.queryByRole("alert"));
		expect(screen.getByRole("alert").textContent).toContain("No server");
		expect(form.index).toBe(0);
		await button("Continue");
		settle.ok();
		await until(() => form.index === 1);
		await fill(input(), "Labels");
		await button("Add item");
		await until(() => added.length === 1);
		// A reload restores the step and its items.
		const again = proposal(create);
		expect(again.form.index).toBe(1);
		expect(again.form.values.items).toEqual([{ name: "Labels" }]);
		localStorage.clear();
	});
});

describe("answering while onleave runs (#2624)", () => {
	it("keeps the answer the server got", async () => {
		let ok!: () => void;
		const screen = render(Harness, {
			options: {
				steps: [
					{
						id: "kind",
						label: "Kind",
						kind: "choice",
						options: [
							{ value: "a", label: "Alpha" },
							{ value: "b", label: "Beta" },
						],
						onleave: () => new Promise<void>((done) => (ok = done)),
					},
					{ id: "note", label: "Note", kind: "text", optional: true },
				],
			},
		});
		const form = screen.exports.form as StepForm;
		await click(screen.getByRole("option", { name: "Alpha" }));
		await click(screen.getByRole("option", { name: "Beta" }));
		ok();
		await until(() => form.index === 1);
		expect(form.values.kind).toBe("a");
	});
});
