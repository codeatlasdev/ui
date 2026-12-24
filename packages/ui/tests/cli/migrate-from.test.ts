import { afterAll, describe, expect, it, spyOn } from "bun:test";
import { readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgv } from "../../src/cli/main/argv.ts";
import { CODE_COMMANDS } from "../../src/cli/main/code.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

// #2833: bare `migrate --write` ran the px-to-step codemod of 3.0.0 over 5.x code and divided every gap by 4.
const PAGE = `<script lang="ts">
	import { Stack, Text } from "@codeatlasdev/ui";
</script>

<Stack gap={2}><Text>a</Text></Stack>
`;

async function run(...argv: string[]) {
	const dir = tmpDir("ca-from-");
	symlinkSync(
		join(import.meta.dir, "../../../node_modules"),
		join(dir, "node_modules"),
		"junction"
	);
	writeFileSync(join(dir, "page.svelte"), PAGE);
	const cwd = spyOn(process, "cwd").mockReturnValue(dir);
	const err: string[] = [];
	const stderr = spyOn(process.stderr, "write").mockImplementation((t) => err.push(String(t)) > 0);
	const stdout = spyOn(console, "log").mockImplementation(() => {});
	try {
		const code = await CODE_COMMANDS.migrate(
			parseArgv(["migrate", ...argv, join(dir, "page.svelte")]),
			{
				dist: join(dir, "dist"),
			} as never
		);
		return { code, err: err.join(""), page: readFileSync(join(dir, "page.svelte"), "utf8") };
	} finally {
		cwd.mockRestore();
		stderr.mockRestore();
		stdout.mockRestore();
	}
}

describe("migrate without --from (#2833)", () => {
	it("rewrites nothing and names the command to run", async () => {
		const r = await run("--write");
		expect(r.page).toBe(PAGE);
		expect(r.code).toBe(1);
		expect(r.err).toContain("migrate --from 4 --to 5");
	});

	it("takes a full version and leaves 5.x spacing alone", async () => {
		expect((await run("--from", "5.0.0", "--write")).page).toBe(PAGE);
	});
});
