import { describe, expect, it } from "bun:test";
import { wrapPrompt } from "../../../../tools/skill-eval/agents.ts";
import { onFreePort, why } from "../../../../tools/skill-eval/measure.ts";

// #1649: the harness runs the dev server the agent works against (an agent's own backgrounded server is denied in
// headless mode, and the skill lost its audit), and a server that does not start is the harness's failure,
// retried and reported whole, never a score of 0 for the model.

describe("the agent is told about the running dev server, in the same words in both arms", () => {
	it("names the URL and asks it not to start another", () => {
		const p = wrapPrompt("Build the screen.", "http://127.0.0.1:5301");
		expect(p).toContain("http://127.0.0.1:5301");
		expect(p).toContain("do not start another");
		expect(p.endsWith("Build the screen.")).toBe(true);
	});
});

describe("a server start that fails is retried on another port", () => {
	it("probes a fresh port for each try until one starts", async () => {
		const tried: number[] = [];
		const port = await onFreePort(async (p) => {
			tried.push(p);
			return tried.length === 3;
		}, 3);
		expect(tried.length).toBe(3);
		expect(port).toBe(tried[2]);
	});

	it("gives up after the tries, and says so", async () => {
		expect(await onFreePort(async () => false, 2)).toBeUndefined();
	});
});

describe("why keeps the line after an error that ends in a colon", () => {
	it("the cause of a preview that did not start is not cut off", () => {
		expect(
			why(
				"  ➜  some banner\nerror when starting preview server:\nError: Port 4317 is already in use\n    at x (y.js:1:1)"
			)
		).toBe("error when starting preview server: Error: Port 4317 is already in use");
	});

	it("a one-line error stays one line", () => {
		expect(why("✗ Build failed in 1.9s\nmore")).toBe("✗ Build failed in 1.9s");
	});
});
