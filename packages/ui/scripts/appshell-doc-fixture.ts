// The first ```ts block of .agents/skills/codeatlas-ui/references/appshell.md as a real source file, so the
// root `bun --check` (check:native, ~0.3 s) type-checks it against the AppShell types instead of a unit test
// building a TypeScript program (2.5 s idle, over the 5 s default under load, #1648).
// tests/skills.test.ts fails when the file differs from the doc; regenerate it with
//   bun packages/ui/scripts/appshell-doc-fixture.ts
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DOC = join(import.meta.dir, "../../../.agents/skills/codeatlas-ui/references/appshell.md");
export const FIXTURE = join(import.meta.dir, "../tests/fixtures/skill-docs/appshell.ts");

/** The doc block with the package import pointing at the AppShell source types and the icon package stubbed. */
export function appshellFixture(doc: string): string {
	const block = doc.match(/```ts\n([\s\S]*?)```/)?.[1] ?? "";
	const icons = (block.match(/import \{([^}]*)\} from '@lucide\/svelte';/)?.[1] ?? "")
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
	return `// Generated from references/appshell.md by scripts/appshell-doc-fixture.ts; do not edit.\n${block
		.replace("'@codeatlasdev/ui'", "'../../../src/lib/components/AppShell/types'")
		.replace(/import \{[^}]*\} from '@lucide\/svelte';/, "")
		.concat(
			`\ndeclare const ${icons.map((i) => `${i}: NavModule['icon']`).join(", ")};\nexport {};\n`
		)}`;
}

if (import.meta.main) writeFileSync(FIXTURE, appshellFixture(readFileSync(DOC, "utf8")));
