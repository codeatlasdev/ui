// Where the app's dev server answers (#1810), read from Atlas, which runs it: `atlas.yaml` says which service runs
// in the app's folder (`dir`, `cwd`, or a command that starts with `cd <path> &&`) and `.logs/.tui-status.json`
// says whether it is running and on which port. Once Atlas publishes each service's folder in the status
// (codeatlasdev/atlas#867) the yaml is no longer needed.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";

export interface AtlasService {
	name: string;
	/** The folder its command runs in, relative to the folder of `atlas.yaml` (`""` is that folder). */
	dir: string;
}

export interface ServiceStatus {
	state?: string;
	port?: number | null;
	url?: string | null;
	health?: string | null;
}

/** The dev URL, or why there is none (what was tried and how to get one). */
export type DevUrl = { url: string; service: string } | { url: null; reason: string };

/** Hosts that only answer on this machine or its network, where a dev server speaks plain http. */
const LOCAL_HOST =
	/^(?:(?:[\w-]+\.)?localhost|(?:[\w-]+\.)+local|0\.0\.0\.0|(?:127|10)(?:\.\d+){3}|192\.168(?:\.\d+){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d+){2}|\[::1\])$/i;

/**
 * An address as a person types it (`localhost:5173/x`, `:5173`, `example.com`) with its scheme: http for a local
 * host or an explicit port without a domain, https otherwise. `null`: not an address, so a route (`/orders`).
 */
export function toUrl(arg: string): string | null {
	if (/^https?:\/\//i.test(arg)) return arg;
	if (/^:\d+(?=[/?#]|$)/.test(arg)) return `http://localhost${arg}`;
	const [, host, port] = /^(\[[\da-f:]+\]|[\w-]+(?:\.[\w-]+)*)(:\d+)?(?=[/?#]|$)/i.exec(arg) ?? [];
	if (!host) return null;
	if (LOCAL_HOST.test(host) || (port && !host.includes("."))) return `http://${arg}`;
	const domain = /\.[a-z]{2,}$/i.test(host) && !/\.(?:html?|xml|json|txt|webmanifest)$/i.test(host);
	return domain || port ? `https://${arg}` : null;
}

const unquote = (v: string) => v.trim().replace(/^(['"])(.*)\1$/, "$2");

/** The services of an `atlas.yaml` and their folders. Reads the `services:` block only, two-space indented. */
export function atlasServices(yaml: string): AtlasService[] {
	const out: AtlasService[] = [];
	let inServices = false;
	let current: (AtlasService & { set?: boolean; block?: boolean }) | null = null;
	for (const line of yaml.split(/\r?\n/)) {
		if (/^\S/.test(line)) inServices = /^services:\s*(#.*)?$/.test(line);
		if (!inServices) continue;
		const name = /^ {2}([\w.-]+):\s*(#.*)?$/.exec(line);
		if (name) {
			current = { name: name[1] as string, dir: "" };
			out.push(current);
			continue;
		}
		if (!current) continue;
		const key = /^ {4}(dir|cwd|command):\s*(.*)$/.exec(line);
		if (key) {
			const value = unquote(key[2] as string);
			current.block = key[1] === "command" && /^[|>][-+]?$/.test(value);
			if (key[1] !== "command") {
				current.dir = value;
				current.set = true;
			} else if (!current.set) current.dir = /^cd\s+(\S+)\s*&&/.exec(value)?.[1] ?? current.dir;
			continue;
		}
		// The first line of a block command (`command: |`) may be the `cd`.
		if (current.block && /^ {6,}\S/.test(line)) {
			if (!current.set) current.dir = /^\s*cd\s+(\S+)\s*&&/.exec(line)?.[1] ?? current.dir;
			current.block = false;
		}
	}
	return out.map(({ name, dir }) => ({ name, dir: unquote(dir).replace(/^\.\/?/, "") }));
}

/** The URL of the running service whose folder is the app's (or, failing that, the nearest one that holds it). */
export function resolveDevUrl(
	root: string,
	appDir: string,
	services: AtlasService[],
	status: Record<string, ServiceStatus>
): DevUrl {
	const app = resolve(appDir);
	const depth = (s: AtlasService) => {
		const d = resolve(root, s.dir);
		return d === app ? Infinity : app.startsWith(d + sep) ? d.length : -1;
	};
	const ranked = services.map((s) => [s, depth(s)] as const).filter(([, d]) => d >= 0);
	const best = Math.max(...ranked.map(([, d]) => d));
	const here = ranked.filter(([, d]) => d === best).map(([s]) => s);
	if (!here.length)
		return {
			url: null,
			reason: `no service of atlas.yaml runs in ${appDir} (services: ${services.map((s) => s.name).join(", ") || "none"})`,
		};
	const running = here.filter((s) => status[s.name]?.state === "running");
	if (running.length > 1)
		return {
			url: null,
			reason: `more than one running service could be the app (${running.map((s) => s.name).join(", ")}): pass the URL`,
		};
	const [svc] = running;
	if (!svc)
		return {
			url: null,
			reason: `${here.map((s) => `${s.name} is ${status[s.name]?.state ?? "not started"}`).join(", ")}: start it (atlas_up, or \`atlas dev\`)`,
		};
	const st = status[svc.name] as ServiceStatus;
	const origin = (u: string | null | undefined) =>
		u && /^https?:\/\//.test(u) ? new URL(u).origin : null;
	const url = st.port ? `http://localhost:${st.port}` : (origin(st.url) ?? origin(st.health));
	return url
		? { url, service: svc.name }
		: { url: null, reason: `${svc.name} is running but Atlas reports no port or URL for it` };
}

/** {@link resolveDevUrl} for the app in `appDir`: finds the `atlas.yaml` above it and reads its status file. */
export function findDevUrl(appDir: string): DevUrl {
	let root = resolve(appDir);
	while (!existsSync(join(root, "atlas.yaml"))) {
		const up = dirname(root);
		if (up === root)
			return { url: null, reason: "not an Atlas project (no atlas.yaml above it): pass the URL" };
		root = up;
	}
	const statusFile = join(root, ".logs", ".tui-status.json");
	if (!existsSync(statusFile))
		return {
			url: null,
			reason:
				"atlas dev is not running (no .logs/.tui-status.json): start it (atlas_up, or `atlas dev`)",
		};
	let status: Record<string, ServiceStatus>;
	try {
		status = JSON.parse(readFileSync(statusFile, "utf8")).services ?? {};
	} catch {
		return { url: null, reason: `${statusFile} is not JSON (atlas dev is writing it?): try again` };
	}
	const yaml = readFileSync(join(root, "atlas.yaml"), "utf8");
	return resolveDevUrl(root, appDir, atlasServices(yaml), status);
}
