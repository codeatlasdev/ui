import { describe, expect, it } from "bun:test";
import { createApprovalGate } from "../../src/lib/components/Chat/approval-gate.js";
import { retryTurn } from "../../src/lib/components/Chat/chat.js";

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

describe("createApprovalGate (#1201)", () => {
	it("the tool does not run before the user approves", async () => {
		const gate = createApprovalGate();
		let ran = 0;
		const result = gate.run("c1", () => {
			ran++;
			return { saved: true };
		});
		await tick();
		expect(ran).toBe(0);
		expect(gate.pending).toEqual(["c1"]);
		gate.approve("c1");
		expect(await result).toEqual({ saved: true });
		expect(ran).toBe(1);
		expect(gate.pending).toEqual([]);
	});

	it("a denial resolves { denied: true } and never runs the tool", async () => {
		const gate = createApprovalGate();
		let ran = 0;
		const result = gate.run("c1", () => ran++);
		gate.deny("c1");
		expect(await result).toEqual({ denied: true });
		expect(ran).toBe(0);
	});

	it("wait resolves with the answer, also when it came first", async () => {
		const gate = createApprovalGate();
		gate.approve("early");
		expect(await gate.wait("early")).toEqual({ approved: true });
		const late = gate.wait("late");
		gate.deny("late");
		expect(await late).toEqual({ denied: true });
	});

	it("the first answer wins", async () => {
		const gate = createApprovalGate();
		const result = gate.wait("c1");
		gate.deny("c1");
		gate.approve("c1");
		expect(await result).toEqual({ denied: true });
	});

	it("calls are independent", async () => {
		const gate = createApprovalGate();
		const a = gate.wait("a");
		const b = gate.wait("b");
		gate.approve("b");
		expect(await b).toEqual({ approved: true });
		expect(gate.pending).toEqual(["a"]);
		gate.deny("a");
		expect(await a).toEqual({ denied: true });
	});
});

type M = { id: string; role: "user" | "assistant"; text: string };
const m = (id: string, role: M["role"], text: string): M => ({ id, role, text });
const users = (list: M[]) => list.filter((x) => x.role === "user").length;

describe("retryTurn (#1206)", () => {
	const log = [
		m("1", "user", "hi"),
		m("2", "assistant", "hello"),
		m("3", "user", "budget?"),
		m("4", "assistant", "err"),
	];

	it("drops the failed answer and keeps the question once", () => {
		const { messages, question } = retryTurn(log, "4");
		expect(messages.map((x) => x.id)).toEqual(["1", "2", "3"]);
		expect(question?.id).toBe("3");
		expect(users(messages)).toBe(users(log));
	});

	it("drops what came after the failed answer too", () => {
		const { messages } = retryTurn([...log, m("5", "user", "budget?")], "4");
		expect(messages.map((x) => x.id)).toEqual(["1", "2", "3"]);
	});

	it("collapses a question an earlier retry already repeated", () => {
		const dup = [m("1", "user", "budget?"), m("2", "user", "budget?"), m("3", "assistant", "err")];
		const { messages } = retryTurn(dup, "3", (x) => x.text);
		expect(messages.map((x) => x.id)).toEqual(["2"]);
		expect(users(messages)).toBe(1);
	});

	it("leaves two different questions alone", () => {
		const two = [m("1", "user", "a"), m("2", "user", "b"), m("3", "assistant", "err")];
		expect(retryTurn(two, "3", (x) => x.text).messages).toHaveLength(2);
	});

	it("an unknown id still drops a trailing failed answer", () => {
		expect(retryTurn(log, "nope").messages.map((x) => x.id)).toEqual(["1", "2", "3"]);
	});
});
