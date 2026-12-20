/**
 * The dev side of the audit overlay (#1584), shared by `caThemePlugin` and the Astro integration: serves the
 * client (`virtual:codeatlas-ui/audit`, which imports `./audit-client`), keeps the findings the page POSTs to
 * `/__ca/audit` and gives them back on a GET, so an agent reads them without a browser.
 *
 * Everything is inert unless `configureServer` ran, which only `vite dev` does: a build, `vite preview` and SSR
 * never see the client, and nothing imports it, so a production bundle has none of its bytes.
 */
import { existsSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import type { HtmlTagDescriptor, Plugin } from "vite";

/** The id the page imports, and the URL Vite serves it at. */
export const AUDIT_MODULE = "virtual:codeatlas-ui/audit";
const RESOLVED = `\0${AUDIT_MODULE}`;
const AUDIT_URL = `/@id/__x00__${AUDIT_MODULE}`;
/** Where the findings are posted and read. */
export const AUDIT_PATH = "/__ca/audit";

/** The client's file: `.js` in the published package, `.ts` in this repository's sources. */
const CLIENT = ["js", "ts"]
	.map((ext) => fileURLToPath(new URL(`./audit-client.${ext}`, import.meta.url)))
	.find((f) => existsSync(f)) as string;

/** What the page last reported for a route. */
interface AuditReport {
	route: string;
	at: string;
	viewport?: { width: number; height: number };
	scheme?: string;
	findings: unknown[];
}

const MAX_BODY = 1_000_000;

/** The hooks that serve the overlay: spread them into a Vite plugin (`transformIndexHtml` is composed by the caller through `tags`). */
export interface AuditHooks {
	hooks: Pick<Plugin, "resolveId" | "load" | "transform" | "configureServer">;
	/** Script tags for the HTML of plain Vite apps; empty outside `vite dev`. */
	tags(): HtmlTagDescriptor[];
}

function readBody(req: IncomingMessage): Promise<string | null> {
	return new Promise((resolve) => {
		let size = 0;
		const chunks: Buffer[] = [];
		req.on("data", (c: Buffer) => {
			size += c.length;
			if (size > MAX_BODY) {
				resolve(null);
				req.destroy();
			} else chunks.push(c);
		});
		req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
		req.on("error", () => resolve(null));
	});
}

function send(res: ServerResponse, status: number, body?: unknown) {
	res.statusCode = status;
	if (body === undefined) return res.end();
	res.setHeader("content-type", "application/json");
	res.setHeader("cache-control", "no-store");
	res.end(JSON.stringify(body));
}

export function auditHooks(): AuditHooks {
	const reports = new Map<string, AuditReport>();
	let serving = false;

	const hooks: AuditHooks["hooks"] = {
		resolveId(id) {
			return serving && id === AUDIT_MODULE ? RESOLVED : null;
		},
		load(id) {
			return id === RESOLVED
				? `import { installAudit } from ${JSON.stringify(CLIENT.replaceAll("\\", "/"))};\ninstallAudit();`
				: null;
		},
		// SvelteKit never serves index.html (no `transformIndexHtml`), but its client always starts from this
		// file in dev: import the overlay from there, on the client only.
		transform(code, id, options) {
			if (!serving || options?.ssr) return null;
			if (!/\/@sveltejs\/kit\/src\/runtime\/client\/entry\.js$/.test(id.split("?")[0] ?? ""))
				return null;
			return { code: `import ${JSON.stringify(AUDIT_MODULE)};\n${code}`, map: null };
		},
		configureServer(server) {
			serving = true;
			const serve = async (
				req: IncomingMessage,
				res: ServerResponse,
				next: (error?: unknown) => void
			) => {
				if (req.method === "GET") {
					const route = new URL(req.url ?? "/", "http://x").searchParams.get("route");
					if (route === null) return send(res, 200, { routes: Object.fromEntries(reports) });
					const report = reports.get(route);
					return report
						? send(res, 200, report)
						: send(res, 404, { error: `no report for ${route}` });
				}
				if (req.method !== "POST") return next();
				// A cross-site form cannot send this type without a preflight: no other page writes here.
				if (!req.headers["content-type"]?.startsWith("application/json")) return send(res, 415);
				const raw = await readBody(req);
				let data: Partial<AuditReport> | null = null;
				try {
					data = raw === null ? null : JSON.parse(raw);
				} catch {
					data = null;
				}
				if (!data || typeof data.route !== "string" || !Array.isArray(data.findings))
					return send(res, 400, { error: "expected { route, findings }" });
				const { route, findings, viewport, scheme } = data;
				reports.set(route, {
					route,
					at: new Date().toISOString(),
					...(viewport ? { viewport } : {}),
					...(scheme ? { scheme } : {}),
					findings,
				});
				send(res, 204);
			};
			// A throw answers 500 through connect instead of leaving the request open.
			server.middlewares.use(
				AUDIT_PATH,
				(req, res, next) => void serve(req, res, next).catch(next)
			);
		},
	};
	return {
		hooks,
		tags: () =>
			serving
				? [{ tag: "script", attrs: { type: "module", src: AUDIT_URL }, injectTo: "body" }]
				: [],
	};
}
