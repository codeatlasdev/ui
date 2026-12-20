import { readFileSync } from "node:fs";
import { join } from "node:path";

const TOOLS = join(import.meta.dir, "../../src/cli/mcp/tools");

/** The names ca-ui-mcp registers, read from its source (src/cli/mcp/tools/*.ts, #1923): no build needed. */
export const registeredTools = (): string[] =>
	[...new Bun.Glob("*.ts").scanSync(TOOLS)].flatMap((f) =>
		[...readFileSync(join(TOOLS, f), "utf8").matchAll(/registerTool\(\s*"([a-z_]+)"/g)].map(
			(m) => m[1]
		)
	);
