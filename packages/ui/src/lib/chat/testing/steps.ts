// The steps of a script, and which of them one run plays.
import { textOf } from "../reducer.js";
import type { AgentEvent, Interrupt, RunAgentInput } from "../types.js";

export type Step =
	| { say: string }
	| { reason: string }
	| { tool: string; args: unknown; result?: unknown }
	| { activity: string; content: Record<string, unknown> }
	| { state: unknown }
	| { interrupt: Interrupt[] }
	| { custom: string; value: unknown }
	| { event: AgentEvent }
	| { wait: number }
	| { hold: true }
	| { fail: string; message?: string }
	| { drop: true };

export const say = (text: string): Step => ({ say: text });
export const reason = (text: string): Step => ({ reason: text });
/** Without `result` it is a frontend call: the run ends and the browser answers it. */
export const callTool = (name: string, args: unknown = {}, result?: unknown): Step => ({
	tool: name,
	args,
	result,
});
export const activity = (type: string, content: Record<string, unknown>): Step => ({
	activity: type,
	content,
});
export const state = (snapshot: unknown): Step => ({ state: snapshot });
export const interrupt = (...interrupts: Interrupt[]): Step => ({ interrupt: interrupts });
export const custom = (name: string, value: unknown): Step => ({ custom: name, value });
/** Any protocol event as it is: steps, subagents, deltas. */
export const emit = (event: AgentEvent): Step => ({ event });
/** For demos. */
export const wait = (ms: number): Step => ({ wait: ms });
/** Stays open until the run is stopped, so a test of Stop needs no timer. */
export const hold = (): Step => ({ hold: true });
export const fail = (code: string, message?: string): Step => ({ fail: code, message });
/** The stream ends with no terminal event, as a cut connection does. */
export const drop = (): Step => ({ drop: true });

/** Keys match the last question (substring, any case); `"*"` is the fallback. */
export type Script = Record<string, Step[]> | ((input: RunAgentInput) => Step[]);

/** What the script says for this run: a resumed or tool-result run plays the steps after the ones already played. */
export function stepsFor(script: Script, input: RunAgentInput): Step[] {
	if (typeof script === "function") return script(input);
	const at = input.messages.findLastIndex((m) => m.role === "user");
	const question = textOf(input.messages[at]).toLowerCase();
	const key = Object.keys(script).find((k) => k !== "*" && question.includes(k.toLowerCase()));
	const steps = script[key ?? "*"] ?? [];
	// One run per frontend call or interrupt: skip as many stops as this turn already answered.
	let answered = input.messages.slice(at + 1).filter((m) => m.role === "tool").length;
	let resumed = input.resume ? 1 : 0;
	let from = 0;
	steps.forEach((step, i) => {
		if ("tool" in step && answered > 0) {
			answered--;
			if (step.result === undefined) from = i + 1;
		} else if ("interrupt" in step && resumed > 0) {
			resumed--;
			from = i + 1;
		}
	});
	return steps.slice(from);
}
