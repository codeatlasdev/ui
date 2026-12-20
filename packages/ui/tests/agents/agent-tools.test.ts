import { describe, expect, it, jest } from "bun:test";
import { defineAgentTool, getModelContext, registerAgentTools } from "../../src/lib/agent/tools.js";

// #1188: WebMCP tools register on `document.modelContext` or, failing that, `navigator.modelContext`,
// and leave again when the signal aborts.
function context() {
	return { registerTool: jest.fn(), unregisterTool: jest.fn() };
}
const tool = (name: string) =>
	defineAgentTool({
		name,
		description: name,
		inputSchema: { type: "object" },
		execute: async () => "ok",
	});
const A = tool("a");
const B = tool("b");

describe("getModelContext (#1188)", () => {
	it("prefers document.modelContext over navigator.modelContext", () => {
		const d = context();
		const n = context();
		expect(getModelContext({ document: { modelContext: d }, navigator: { modelContext: n } })).toBe(
			d
		);
	});

	it("falls back to navigator.modelContext", () => {
		const n = context();
		expect(getModelContext({ document: {}, navigator: { modelContext: n } })).toBe(n);
	});

	it("ignores an object without registerTool and unregisterTool", () => {
		expect(getModelContext({ document: { modelContext: {} }, navigator: {} })).toBeUndefined();
	});
});

describe("registerAgentTools (#1188)", () => {
	it("registers every tool on navigator.modelContext when document has none", () => {
		const n = context();
		const h = registerAgentTools([A, B], { env: { document: {}, navigator: { modelContext: n } } });
		expect(n.registerTool.mock.calls.map((c) => c[0].name)).toEqual(["a", "b"]);
		expect(h.supported).toBe(true);
		expect(h.registered).toEqual(["a", "b"]);
	});

	it("unregisters each tool once when the signal aborts", () => {
		const n = context();
		const ctl = new AbortController();
		registerAgentTools([A, B], {
			signal: ctl.signal,
			env: { document: {}, navigator: { modelContext: n } },
		});
		expect(n.unregisterTool).not.toHaveBeenCalled();
		ctl.abort();
		ctl.abort();
		expect(n.unregisterTool.mock.calls.map((c) => c[0])).toEqual(["a", "b"]);
	});

	it("registers nothing when the signal is already aborted", () => {
		const n = context();
		const h = registerAgentTools([A], {
			signal: AbortSignal.abort(),
			env: { document: {}, navigator: { modelContext: n } },
		});
		expect(n.registerTool).not.toHaveBeenCalled();
		expect(h.registered).toEqual([]);
	});

	it("does not throw without either API and reports unsupported", () => {
		const h = registerAgentTools([A], { env: { document: {}, navigator: {} } });
		expect(h.supported).toBe(false);
		expect(h.registered).toEqual([]);
		expect(() => h.unregister()).not.toThrow();
	});

	it("keeps going when one tool throws, and lists it as failed", () => {
		const n = context();
		const boom = new Error("duplicate");
		n.registerTool.mockImplementationOnce(() => {
			throw boom;
		});
		const h = registerAgentTools([A, B], { env: { document: {}, navigator: { modelContext: n } } });
		expect(h.registered).toEqual(["b"]);
		expect(h.failed).toEqual([{ name: "a", error: boom }]);
		h.unregister();
		expect(n.unregisterTool.mock.calls.map((c) => c[0])).toEqual(["b"]);
	});

	it("unregister() is idempotent and survives an unregisterTool that throws", () => {
		const n = context();
		n.unregisterTool.mockImplementation(() => {
			throw new Error("gone");
		});
		const h = registerAgentTools([A, B], { env: { document: {}, navigator: { modelContext: n } } });
		expect(() => h.unregister()).not.toThrow();
		h.unregister();
		expect(n.unregisterTool).toHaveBeenCalledTimes(2);
	});

	it("reads the real globals when no env is given", () => {
		const n = context();
		const g = globalThis as { navigator?: unknown; document?: unknown };
		const saved = { navigator: g.navigator, document: g.document };
		g.navigator = { modelContext: n };
		g.document = {};
		try {
			registerAgentTools([A]);
		} finally {
			g.navigator = saved.navigator;
			g.document = saved.document;
		}
		expect(n.registerTool).toHaveBeenCalledTimes(1);
	});
});
