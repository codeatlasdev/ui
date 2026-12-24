import type { ApprovalRequest, ChatTool, StandardSchema, ToolViewProps } from "./types.js";

type Infer<S> = S extends StandardSchema<infer T> ? T : any;

/**
 * A tool of the agent, with the input typed from its schema. The shape of `defineAgentTool` (WebMCP) plus
 * what a chat needs, so one definition also works with `registerAgentTools`.
 */
export function defineChatTool<
	S extends StandardSchema | Record<string, unknown> | undefined,
	O = unknown,
>(
	tool: Omit<ChatTool<Infer<S>, O>, "inputSchema" | "view"> & {
		inputSchema?: S;
		view?: ChatTool<Infer<S>, O>["view"];
	}
): ChatTool<Infer<S>, O> {
	return tool as ChatTool<Infer<S>, O>;
}

/** The props of the view of a tool defined with `defineChatTool`. */
export type ViewPropsOf<T> = T extends ChatTool<infer I, infer O> ? ToolViewProps<I, O> : never;

const standard = (schema: unknown) => (schema as StandardSchema | undefined)?.["~standard"];

/** The tools the agent is told about: the ones the browser runs. */
export function toolSpecs(tools: readonly ChatTool[]) {
	return tools
		.filter((t) => t.execute)
		.map((t) => {
			const spec = standard(t.inputSchema);
			if (spec && !spec.jsonSchema)
				throw new Error(
					`Tool "${t.name}": inputSchema does not export JSON Schema (~standard.jsonSchema). Use zod 4 or pass a JSON Schema.`
				);
			return {
				name: t.name,
				description: t.description ?? "",
				parameters: spec?.jsonSchema
					? spec.jsonSchema.input({ target: "draft-2020-12" })
					: (t.inputSchema ?? { type: "object", properties: {} }),
			};
		});
}

/** The validated input, or the reason it was refused. Model arguments are untrusted. */
export function validate(
	schema: unknown,
	input: unknown
): { value: unknown } | { error: string } | Promise<{ value: unknown } | { error: string }> {
	const read = (result: any) =>
		result.issues
			? { error: result.issues.map((i: { message: string }) => i.message).join("; ") }
			: { value: result.value };
	const spec = standard(schema);
	if (!spec) {
		return input !== null && typeof input === "object" && !Array.isArray(input)
			? { value: input }
			: { error: "arguments must be an object" };
	}
	const result = spec.validate(input) as any;
	return typeof result?.then === "function" ? result.then(read) : read(result);
}

/** "list_open_orders" → "List open orders": what a person reads when a tool has no label. */
export function toolTitle(name: string): string {
	const words = name
		.replace(/([a-z\d])([A-Z])/g, "$1 $2")
		.replace(/[_\-.:]+/g, " ")
		.trim()
		.toLowerCase();
	return words.charAt(0).toUpperCase() + words.slice(1);
}

export function toolLabel(tool: ChatTool | undefined, name: string, done: boolean): string {
	const label = tool?.label;
	if (!label) return toolTitle(name);
	return typeof label === "string" ? label : done ? label.done : label.running;
}

/** What to ask before this call runs, or `null` when nothing has to be asked. */
export function approvalOf(tool: ChatTool | undefined, input: unknown): ApprovalRequest | null {
	if (!tool?.execute || !tool.approval) return null;
	const fallback = { summary: toolLabel(tool, tool.name, false) };
	if (tool.approval === true) return fallback;
	try {
		return tool.approval(input) || null;
	} catch {
		// Arguments the tool did not expect: ask, never run unasked.
		return fallback;
	}
}
