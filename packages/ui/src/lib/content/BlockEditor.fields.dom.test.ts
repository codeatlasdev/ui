import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../tests/_helpers/dom-layer/popover.ts";
import { checkA11y, fill, render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import BlockEditor from "./BlockEditor.svelte";
import { type Block, defineBlocks } from "./blocks.js";

stubPopoverApi();

let attempts = 0;
const set = defineBlocks({
	card: {
		fields: {
			image: {
				kind: "object",
				fields: {
					src: {
						kind: "image",
						upload: async (file: File) => {
							if (attempts++ === 0) throw new Error("offline");
							return `https://cdn.test/${file.name}`;
						},
					},
					alt: { kind: "short" },
				},
			},
			fileId: {
				kind: "select",
				options: [
					{ value: 7, label: "Terms" },
					{ value: 9, label: "Prices" },
				],
			},
		},
	},
});

const stored = (): Block[] => [
	{ id: "a", type: "card", image: { src: "", alt: "Old", focal: 0.4 }, fileId: 9, legacy: true },
	{ id: "b", type: "unknown", payload: [1] },
];

function setup() {
	let last: Block[] | undefined;
	const screen = render(BlockEditor, {
		blocks: stored(),
		set: set as never,
		label: "Content",
		onchange: (b: Block[]) => (last = b),
	} as never);
	return { ...screen, last: () => last };
}

// #2535: a stored format is edited without rewriting it.
describe("BlockEditor object, image and select fields", () => {
	it("saves a nested value at its path and keeps every other key", async () => {
		const { container, last } = setup();
		expect(last()).toBeUndefined();
		const alt = [...container.querySelectorAll("input")].find((i) => i.value === "Old");
		await fill(alt as HTMLInputElement, "New");
		const want = stored();
		(want[0].image as { alt: string }).alt = "New";
		expect(JSON.parse(JSON.stringify(last()))).toEqual(want);
		expect(container.textContent).toContain("Prices");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("uploads, shows the failure, retries and stores the URL", async () => {
		const { container, last } = setup();
		const input = await until(() => container.querySelector<HTMLInputElement>("input[type=file]"));
		Object.defineProperty(input, "files", { value: [new File(["x"], "a.png")] });
		input.dispatchEvent(new Event("change", { bubbles: true }));
		const retry = await until(() =>
			[...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Try again"))
		);
		expect(container.querySelector("[role=alert]")).not.toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
		retry.click();
		await until(() => last() || null);
		expect((last() as Block[])[0].image).toEqual({
			src: "https://cdn.test/a.png",
			alt: "Old",
			focal: 0.4,
		});
	});
});
