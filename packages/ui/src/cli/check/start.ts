// What a `<agent>-start` hook answers: the routing and the rule of the hook, in each agent's session-start envelope.
import type { DevUrl } from "../dev-url.ts";
import type { Agent } from "./emit.ts";

/** Where `audit_screen` points (#1810), and whether the stop hook audits the changed routes (`"stopAudit": true`, #2122). */
function auditLine(start?: { dev: DevUrl; audits: boolean }): string {
	if (!start) return "";
	const { dev, audits } = start;
	const stop = audits ? " Before you stop, a hook audits the routes you changed there." : "";
	return dev.url === null
		? ` No dev server was found (${dev.reason}); \`audit_screen\` needs its URL.${audits ? " The hook before you stop audits the routes you changed once one runs." : ""}`
		: ` The dev server is ${dev.url} (Atlas service ${dev.service}): \`audit_screen\` and \`codeatlas-ui audit\` use it when given no URL.${stop}`;
}

/** What a session-start hook tells the model: the routing and the rule of the hook, in one short message. */
export const startText = (known: number, dev?: { dev: DevUrl; audits: boolean }): string =>
	`codeatlas-ui is set up in this project. For any screen, page or component built with @codeatlasdev/ui, read the \`codeatlas-ui\` skill first. A screen is done when \`check_svelte\` (MCP, or \`codeatlas-ui check --changed\`) and \`audit_screen\` are clean, or every finding is answered. After each edit a hook reports only the findings that are new since this session started${known ? ` (${known} already in the project ${known === 1 ? "is" : "are"} not listed)` : ""}.${auditLine(dev)}`;

/** The `*-start` envelope of `agent`. */
export function startEnvelope(agent: Agent, text: string): string {
	switch (agent) {
		case "omp":
			return text;
		case "claude":
		case "codex":
			return JSON.stringify({
				hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: text },
			});
		case "cursor":
			return JSON.stringify({ additional_context: text });
		case "gemini":
			return JSON.stringify({ hookSpecificOutput: { additionalContext: text } });
		case "copilot":
			return JSON.stringify({ additionalContext: text });
	}
}
