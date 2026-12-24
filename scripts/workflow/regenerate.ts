// `bun run regenerate`: rewrite every generated file and lower every ratchet ceiling, before the gate reads them.
// What writes a source of the next step runs in order; the ratchets and the size limits run beside it.
import { cli } from "../lib/cli.ts";
import { gateSteps } from "../lib/cpu-cap.ts";
import { git, lines } from "../lib/proc.ts";
import { runSteps } from "./schedule.ts";

interface Task {
	name: string;
	cmd: string[];
	needs?: string;
	/** Red means a file is over its ceiling or budget: `validate` judges that, the files are written anyway. */
	ratchet?: boolean;
}

const UI = ["bun", "run", "--cwd", "packages/ui"];
export const TASKS: Task[] = [
	{ name: "format", cmd: ["bunx", "oxfmt"] },
	{ name: "themes", cmd: [...UI, "themes"], needs: "format" },
	{
		name: "breakpoints",
		cmd: ["bun", "packages/ui/scripts/breakpoints.ts", "--write"],
		needs: "themes",
	},
	{
		name: "transparency sheet",
		cmd: ["bun", "packages/ui/scripts/build-transparency.ts"],
		needs: "format",
	},
	{ name: "manifest and skill", cmd: [...UI, "manifest", "--", "--skill"], needs: "breakpoints" },
	{ name: "build package", cmd: ["bun", "run", "build:pkg"], needs: "manifest and skill" },
	{
		name: "duplicate ratchet",
		cmd: ["bun", "run", "lint:dupes", "--update"],
		needs: "format",
		ratchet: true,
	},
	{
		name: "size ratchet",
		cmd: ["bun", "run", "lint:size", "--update"],
		needs: "format",
		ratchet: true,
	},
	{
		name: "literal ratchet",
		cmd: ["bun", "run", "lint:literals", "--update"],
		needs: "format",
		ratchet: true,
	},
	{ name: "size limits", cmd: [...UI, "size:update"], needs: "build package", ratchet: true },
];

if (import.meta.main) {
	const { flags } = cli({
		usage: `usage: bun run regenerate             generated files and ratchet ceilings, up to date
       bun run regenerate --dry-run   the commands, without running them
       bun run regenerate --json      the result on stdout as JSON
Exit 1 when a file could not be generated. A file over its ceiling is only reported: validate fails on it.`,
		options: { "dry-run": { type: "boolean" }, json: { type: "boolean" } },
	});
	const print = flags.json ? console.error : console.log;
	const results: { name: string; ok: boolean; seconds: number }[] = [];
	if (flags["dry-run"]) {
		if (flags.json) console.log(JSON.stringify(TASKS));
		else for (const t of TASKS) console.log(`${t.name.padEnd(20)}${t.cmd.join(" ")}`);
		process.exit(0);
	}
	const skipped = await runSteps(TASKS, gateSteps(TASKS.length), async (t) => {
		const start = performance.now();
		const proc = Bun.spawn(t.cmd, { stdout: "pipe", stderr: "pipe" });
		const [out, err, code] = await Promise.all([
			new Response(proc.stdout).text(),
			new Response(proc.stderr).text(),
			proc.exited,
		]);
		const seconds = Number(((performance.now() - start) / 1000).toFixed(1));
		results.push({ name: t.name, ok: code === 0, seconds });
		const mark = code === 0 ? "✓" : t.ratchet ? "! over its ceiling" : "✗";
		print(`  ${mark} ${t.name} (${seconds}s)${code === 0 ? "" : `\n${out}${err}`}`);
		// A ratchet over its ceiling still wrote what it could: nothing depends on it.
		return code === 0 || t.ratchet === true;
	});
	const changed = lines(git(["status", "--porcelain"]));
	const ok =
		!skipped.length && results.every((r) => r.ok || TASKS.find((t) => t.name === r.name)?.ratchet);
	if (flags.json) console.log(JSON.stringify({ ok, results, skipped, changed }));
	else console.log(changed.length ? `changed:\n  ${changed.join("\n  ")}` : "nothing changed");
	if (!ok) console.error("regenerate: failed. Fix the error above, then: bun run regenerate");
	process.exit(ok ? 0 : 1);
}
