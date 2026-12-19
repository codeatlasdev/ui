import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

const dist = process.argv[2];
const s = (await import(`${dist}/theme-script.js`)).themeScript() as string;
const d = await Bun.file(`${dist}/testing/detectors.js`).bytes();
const h = (b: string | Uint8Array) => createHash("sha256").update(b).digest("hex").slice(0, 12);
console.log(
	"PROBE",
	process.arch,
	Bun.version,
	"theme raw",
	s.length,
	h(s),
	"gz",
	gzipSync(s, { level: 9 }).length,
	"| detectors raw",
	d.length,
	h(d),
	"gz",
	gzipSync(d, { level: 9 }).length
);
