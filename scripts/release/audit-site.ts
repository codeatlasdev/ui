/**
 * `bun run audit:site`: the built docs site judged by the library's own audit, by the person about to publish it
 * (not CI and not a gate: it opens a browser). Serves `site/dist`, audits the home page, every template and one or two
 * pages of every other kind, and fails on a page that does not render or has an error. Warnings are listed and do not fail.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { auditScreens } from "../../packages/ui/src/cli/audit/engine.ts";
import { formatText, stopped } from "../../packages/ui/src/cli/audit/format.ts";
import { cli, refuse } from "../lib/cli.ts";

const USAGE = `usage: bun run audit:site [routes...]   the audit on the built site (bun run --cwd site build first)
  --dist <dir>        the built site (default site/dist)
  --viewports <list>  widths, comma separated (default 390,1280; the 320 px check always runs)
  --jobs <n>          browsers side by side (default 3)`;

const PAGES = [
	"/theme/",
	"/changelog/",
	"/changelog/5.2.0/",
	"/styles/",
	"/styles/swiss/",
	"/atlas/",
	"/atlas/neobrutalism/",
	"/gallery/",
	"/gallery/page-stride/",
	"/docs/",
	"/docs/display/",
	"/docs/getting-started/installation/",
	"/docs/getting-started/theming/",
	"/docs/getting-started/audit/",
	"/docs/inputs/button/",
	"/docs/display/data-table/",
];

const { flags, args } = cli({
	usage: USAGE,
	options: {
		dist: { type: "string" },
		viewports: { type: "string" },
		jobs: { type: "string" },
	},
	args: [0, 500],
});

const root = resolve(import.meta.dir, "../..");
const dist = resolve(flags.dist ?? join(root, "site/dist"));
if (!existsSync(join(dist, "templates")))
	refuse(`no built site in ${dist}: run bun run --cwd site build`);

const templates = [...new Bun.Glob("templates/**/index.html").scanSync(dist)]
	.map((f) => `/${f.replace(/index\.html$/, "")}`)
	.sort();
const routes = args.length ? args : ["/", ...templates, ...PAGES];

const server = Bun.serve({
	hostname: "127.0.0.1",
	port: 0,
	fetch(request) {
		let path = join(dist, decodeURIComponent(new URL(request.url).pathname));
		if (existsSync(path) && statSync(path).isDirectory()) path = join(path, "index.html");
		return path.startsWith(dist) && existsSync(path)
			? new Response(Bun.file(path))
			: new Response("not found", { status: 404 });
	},
});

const parts = join(root, "packages/ui/dist/parts.json");
const jobs = Math.max(1, Math.min(Number(flags.jobs ?? 3) || 1, routes.length));
const out = join(root, ".cache/audit-site");
const reports = await Promise.all(
	Array.from({ length: jobs }, (_, job) =>
		auditScreens({
			url: server.url.href,
			routes: routes.filter((_, i) => i % jobs === job),
			viewports: (flags.viewports ?? "390,1280").split(",").map(Number),
			parts: existsSync(parts) ? JSON.parse(readFileSync(parts, "utf8")) : undefined,
			out: join(out, String(job)),
			log: (line) => console.error(line),
		})
	)
);
await server.stop(true);

const report = {
	...reports[0],
	out,
	routes: reports.flatMap((r) => r.routes).sort((a, b) => a.route.localeCompare(b.route)),
	findings: reports.flatMap((r) => r.findings),
};
console.log(formatText(report));

const failed = report.routes.filter(
	(r) => stopped(r) || r.findings.some((f) => f.severity === "error")
);
console.log(
	failed.length
		? `\naudit:site FAILED on ${failed.length} of ${report.routes.length} pages: ${failed.map((r) => r.route).join(" ")}`
		: `\naudit:site passed: ${report.routes.length} pages with no error`
);
process.exit(failed.length ? 1 : 0);
