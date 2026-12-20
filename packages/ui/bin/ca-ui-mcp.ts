#!/usr/bin/env node
/**
 * ca-ui-mcp: stdio MCP server that answers questions about @codeatlasdev/ui from the generated manifests, offline.
 *
 *   claude mcp add codeatlas-ui -- npx -y -p @codeatlasdev/ui ca-ui-mcp
 *
 * The tools live in src/cli/mcp/tools/ (one module per group); this file only connects the server to stdio.
 */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "../src/cli/mcp/server.ts";

await createServer().connect(new StdioServerTransport());
