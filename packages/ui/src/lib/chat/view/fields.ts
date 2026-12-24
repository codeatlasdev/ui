// How the editable arguments of a request read: label and money, from the request or the schema.
import { toolTitle } from "../tools.js";
import type { AgentChatController, PendingDecision, StandardSchema } from "../types.js";

interface Property {
	title?: string;
	description?: string;
}

function properties(chat: AgentChatController, request: PendingDecision) {
	let schema: unknown;
	if (request.source === "interrupt") {
		const response = request.interrupt.responseSchema as
			| { properties?: { input?: unknown } }
			| undefined;
		schema = response?.properties?.input;
	} else {
		const call = chat.messages
			.flatMap((m) => m.toolCalls ?? [])
			.find((c) => c.id === request.toolCallId);
		const input = chat.options.tools?.find((t) => t.name === call?.function.name)?.inputSchema;
		const standard = (input as StandardSchema | undefined)?.["~standard"];
		schema = standard ? standard.jsonSchema?.input({ target: "draft-2020-12" }) : input;
	}
	return (schema as { properties?: Record<string, Property> } | undefined)?.properties ?? {};
}

export interface Field {
	key: string;
	label: string;
	currency?: string;
}

export function fieldsOf(chat: AgentChatController, request: PendingDecision): Field[] {
	const schema = properties(chat, request);
	return (request.request.editable ?? []).map((key: string) => {
		const own = request.request.fields?.[key];
		const found = Object.hasOwn(schema, key) ? schema[key] : undefined;
		const label = own?.label ?? found?.title ?? found?.description ?? toolTitle(key);
		return { key, label, currency: own?.currency };
	});
}
