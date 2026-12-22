/** `bun run clean:caches`: what every store of caches.ts holds, and with `--clean` its eviction. */
import { entriesOf, evict, STORES } from "./caches.ts";
import { cli } from "./cli.ts";

const { flags } = cli({
	usage: `usage: bun run clean:caches           size of every store the tooling writes, against its cap
       bun run clean:caches --clean   delete what is over its age or size limit`,
	options: { clean: { type: "boolean" } },
});
const clean = flags.clean ?? false;
const mb = (n: number) => `${(n / 1024 ** 2).toFixed(1)} MB`;
for (const s of STORES) {
	const entries = entriesOf(s);
	const size = entries.reduce((sum, e) => sum + e.bytes, 0);
	const { removed, freed } = evict(s, !clean);
	console.log(
		`${s.name.padEnd(20)} ${String(entries.length).padStart(5)} entries ${mb(size).padStart(9)}  cap ${mb(s.maxBytes)}, ${s.maxAgeHours} h  ${clean ? "freed" : "would free"} ${removed} (${mb(freed)})`
	);
}
if (!clean) console.log("\nbun run clean:caches --clean   to free it");
