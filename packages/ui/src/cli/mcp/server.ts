/**
 * The ca-ui-mcp server (#1923): every tool registered on one McpServer; bin/ca-ui-mcp.ts only connects it to stdio.
 * Each module in ./tools registers one group. A new tool goes in the group it belongs to, and its name in the table of
 * site/src/content/docs/getting-started/ai-agents.mdx (tests/mcp-tool-docs.test.ts holds the two equal).
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { manifest } from "./data.ts";
import { registerCatalogTools } from "./tools/catalog.ts";
import { registerChecksTools } from "./tools/checks.ts";
import { registerConceptsTools } from "./tools/concepts.ts";
import { registerContentTools } from "./tools/content.ts";
import { registerDemosTools } from "./tools/demos.ts";
import { registerPartsTools } from "./tools/parts.ts";
import { registerReferenceTools } from "./tools/reference.ts";
import { registerSearchTools } from "./tools/search.ts";

export function createServer(): McpServer {
	const server = new McpServer({ name: "codeatlas-ui", version: manifest.version });
	registerCatalogTools(server);
	registerPartsTools(server);
	registerReferenceTools(server);
	registerDemosTools(server);
	registerSearchTools(server);
	registerConceptsTools(server);
	registerContentTools(server);
	registerChecksTools(server);
	return server;
}
