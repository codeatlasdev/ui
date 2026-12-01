import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import Harness from "./Markdown.test.svelte";
import * as parse from "./parse.js";

vi.mock("./parse.js", async (orig) => {
	const real = await orig<typeof import("./parse.js")>();
	return { ...real, parseBlocks: vi.fn(real.parseBlocks) };
});

// #1126: a new chunk of a 2000-token reply parses and draws only the block still being written.
describe("Markdown re-parses only the last block (#1126)", () => {
	it("a new chunk parses one block, not the whole reply", async () => {
		const done = Array.from(
			{ length: 60 },
			(_, i) => `Paragraph ${i} with **bold** and \`code\`.`
		).join("\n\n");
		const screen = await render(Harness, { source: `${done}\n\nlast`, streaming: true });
		const calls = vi.mocked(parse.parseBlocks);
		calls.mockClear();
		await screen.rerender({ source: `${done}\n\nlast one`, streaming: true });
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(calls).toHaveBeenCalledTimes(1);
		expect(calls.mock.calls[0][0]).toBe("last one");
	});
});
