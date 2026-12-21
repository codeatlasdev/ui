/** Where each dependency stands against npm (`bun run deps`), without network or disk (tests: tooling/deps.test.ts). */
import { type Hold, HOLDS, holdOf } from "./holds.ts";

const DAY = 86_400_000;

/** One version range written in a package.json. */
export interface Pin {
	name: string;
	/** As written: `1.2.3` or `^1.2.3`. */
	range: string;
	/** `package.json#catalog`, `site/package.json#dependencies`, … */
	where: string;
}

/** What npm answers for a package: the `latest` tag and when each version was published. */
export interface Registry {
	latest: string;
	time: Record<string, string>;
}

export interface Row {
	name: string;
	current: string;
	latest: string;
	/** `ready`: `to` can be installed now. `aging`: too young for the release-age guard. `held`: `why` says so. */
	status: "current" | "ready" | "aging" | "held";
	/** The newest version that may be installed today; absent when that is `current`. */
	to?: string;
	/** When `latest` clears the guard (ISO), for `aging` and for a `ready` row whose latest is still too young. */
	clears?: string;
	why?: string;
	where: string[];
}

const bare = (range: string) => range.replace(/^[\^~]/, "");
const stable = (v: string) => /^\d+\.\d+\.\d+$/.test(v);

type Manifest = Record<string, unknown> & { workspaces?: { catalog?: Record<string, string> } };

/** Every pinned npm version of a package.json; `workspace:`, `catalog:` and peer ranges are not pins. */
export function pinsOf(file: string, pkg: Manifest): Pin[] {
	const groups = {
		catalog: pkg.workspaces?.catalog,
		dependencies: pkg.dependencies,
		devDependencies: pkg.devDependencies,
	};
	return Object.entries(groups).flatMap(([group, deps]) =>
		Object.entries((deps ?? {}) as Record<string, string>)
			.filter(([, range]) => /^[\^~]?\d/.test(range))
			.map(([name, range]) => ({ name, range, where: `${file}#${group}` }))
	);
}

/** The state of one package. `minAgeMs` is bunfig's `minimumReleaseAge`. */
export function rowOf(
	pins: Pin[],
	registry: Registry,
	now: number,
	minAgeMs: number,
	holds: Hold[] = HOLDS
): Row {
	const { name } = pins[0];
	const { latest, time } = registry;
	// Two places on two versions: the oldest is what is behind.
	const current = pins.map((p) => bare(p.range)).sort(Bun.semver.order)[0];
	const hold = holdOf(name, holds);
	const allowed = (v: string) => !hold || Bun.semver.order(v, hold.below) < 0;
	const mature = (v: string) => now - Date.parse(time[v]) >= minAgeMs;
	const best = Object.keys(time)
		.filter((v) => stable(v) && Bun.semver.order(v, latest) <= 0 && allowed(v) && mature(v))
		.sort(Bun.semver.order)
		.at(-1);
	const base = { name, current, latest, where: pins.map((p) => p.where) };
	const to = best && Bun.semver.order(best, current) > 0 ? best : undefined;
	const clears =
		allowed(latest) && !mature(latest)
			? new Date(Date.parse(time[latest]) + minAgeMs).toISOString()
			: undefined;
	if (Bun.semver.order(latest, current) <= 0) return { ...base, status: "current" };
	if (to)
		return { ...base, status: "ready", to, clears, why: allowed(latest) ? undefined : hold?.why };
	if (clears) return { ...base, status: "aging", clears };
	return { ...base, status: "held", why: hold?.why };
}

/** The source of a package.json with every `ready` row at its new version; ranges keep their `^` or `~`. */
export function bump(file: string, source: string, rows: Row[]): string {
	let out = source;
	for (const r of rows) {
		if (r.status !== "ready" || !r.to || !r.where.some((w) => w.startsWith(`${file}#`))) continue;
		// Only quoted `"name": "1.2.3"` pairs: a peer range such as `^5.33.0 || ^6` never matches.
		const pin = new RegExp(
			`("${r.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}": "[\\^~]?)\\d+\\.\\d+\\.\\d+(")`,
			"g"
		);
		out = out.replace(pin, (whole, head, tail) =>
			whole.endsWith(`${r.current}"`) ? `${head}${r.to}${tail}` : whole
		);
	}
	return out;
}

const day = (iso: string) => `${iso.slice(0, 16).replace("T", " ")} UTC`;

/** The report a person reads: one line per dependency that is behind. */
export function table(rows: Row[]): string {
	const behind = rows.filter((r) => r.status !== "current");
	if (!behind.length) return `deps: all ${rows.length} are at latest`;
	const w = Math.max(...behind.map((r) => r.name.length));
	const line = (r: Row) => {
		const to = r.to && r.to !== r.latest ? `${r.to} (latest ${r.latest})` : r.latest;
		const note = [r.clears && `latest clears the release-age guard on ${day(r.clears)}`, r.why]
			.filter(Boolean)
			.join("; ");
		return `  ${r.status.padEnd(5)}  ${r.name.padEnd(w)}  ${r.current} -> ${to}${note ? `  ${note}` : ""}`;
	};
	const order = { ready: 0, aging: 1, held: 2, current: 3 };
	const count = (s: Row["status"]) => behind.filter((r) => r.status === s).length;
	return [
		...behind
			.sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name))
			.map(line),
		`deps: ${rows.length - behind.length} of ${rows.length} at latest; ${count("ready")} ready, ${count("aging")} aging, ${count("held")} held`,
	].join("\n");
}

/** `"3d"` or a number of seconds, as bunfig writes `minimumReleaseAge`; 0 without one. */
export function ageMs(value: unknown): number {
	if (typeof value === "number") return value * 1000;
	const m = /^(\d+)\s*([smhdw])$/.exec(String(value ?? ""));
	if (!m) return 0;
	return Number(m[1]) * { s: 1000, m: 60_000, h: 3_600_000, d: DAY, w: 7 * DAY }[m[2] as "d"];
}
