import { afterAll, beforeAll } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const dist = join(import.meta.dir, "../dist");
const bin = join(dist, "bin/ca-ui-mcp.js");

/** True when `bun run build` has produced the stdio server and every named `dist/` data file. */
export const mcpBuilt = (...dataFiles: string[]) =>
	existsSync(bin) && dataFiles.every((f) => existsSync(join(dist, f)));

/**
 * Starts the real stdio server for the enclosing `describe` (closed after it) and returns its client plus
 * `call` (a tool's text and error flag) and `toolNames`.
 */
export function useMcpServer() {
	const client = new Client({ name: "test", version: "0.0.0" });
	beforeAll(async () => {
		await client.connect(new StdioClientTransport({ command: "node", args: [bin] }));
	});
	afterAll(() => client.close());

	const call = async (name: string, args: Record<string, unknown> = {}) => {
		const res = (await client.callTool({ name, arguments: args })) as {
			isError?: boolean;
			content: { text: string }[];
		};
		return { error: res.isError === true, text: res.content[0]?.text ?? "" };
	};
	const toolNames = async () => (await client.listTools()).tools.map((t) => t.name);
	return { client, call, toolNames };
}
