// Astro integration: after the static build, takes the pictures that stand for the full pages in /gallery/ and /templates/.
import { existsSync, globSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { type Browser, chromium } from "@playwright/test";
import type { AstroIntegration } from "astro";
import { evict, STORES, type Store } from "../../scripts/lib/caches.ts";
import { cpuCap } from "../../scripts/lib/cpu-cap.ts";
import { pageShot, SHOTS } from "../src/lib/page-shot.ts";
import { DEMO_EMAIL, DEMO_USER_KEY, demoUser } from "../src/templates/_shared/auth.ts";
import { placeCard, renderCard } from "./og-cache.ts";
import { type Shot, shotsToTake } from "./shot-list.ts";

const STORE = STORES.find((s) => s.name === "page shots") as Store;
const TYPES: Record<string, string> = {
	".html": "text/html",
	".js": "text/javascript",
	".css": "text/css",
	".json": "application/json",
	".svg": "image/svg+xml",
	".woff2": "font/woff2",
};
const ORIGIN = "http://localhost";

/** One page in one scheme and size. Every request is answered from `dist`: nothing leaves the machine. */
async function shoot(browser: Browser, dist: string, { route, scheme, size }: Shot) {
	const { scale, ...viewport } = SHOTS[size];
	const context = await browser.newContext({
		viewport,
		deviceScaleFactor: scale,
		colorScheme: scheme,
		reducedMotion: "reduce",
	});
	try {
		await context.route("**/*", (request) => {
			const url = new URL(request.request().url());
			if (url.origin !== ORIGIN) return request.abort();
			const file = join(
				dist,
				decodeURIComponent(url.pathname),
				url.pathname.endsWith("/") ? "index.html" : ""
			);
			try {
				return request.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] });
			} catch {
				return request.fulfill({ status: 404 });
			}
		});
		// The admin pages are shown signed in, with the account their sign-in page offers. That page itself is not: a
		// signed-in visitor is sent on to the dashboard.
		if (route !== "/templates/admin/sign-in/")
			await context.addInitScript(([key, user]) => localStorage.setItem(key, user), [
				DEMO_USER_KEY,
				JSON.stringify(demoUser(DEMO_EMAIL)),
			] as const);
		const page = await context.newPage();
		await page.goto(`${ORIGIN}${route}?scheme=${scheme}`, { waitUntil: "networkidle" });
		return await page.screenshot({ type: "jpeg", quality: 80 });
	} finally {
		await context.close();
	}
}

export function pageShots(): AstroIntegration {
	return {
		name: "codeatlas-page-shots",
		hooks: {
			"astro:build:done": async ({ dir, logger }) => {
				const dist = fileURLToPath(dir);
				const built = globSync("**/index.html", { cwd: dist });
				const { todo, missing } = shotsToTake(
					built.filter((f) => f.startsWith("templates/")).map((f) => `/${f.slice(0, -10)}`),
					built.map((f) => readFileSync(join(dist, f), "utf8"))
				);
				if (missing.length)
					throw new Error(
						`pictures a page asks for and no page to take them of:\n${missing.join("\n")}`
					);
				const browser = await chromium.launch();
				let hits = 0;
				try {
					let next = 0;
					const worker = async () => {
						for (let shot = todo[next++]; shot; shot = todo[next++]) {
							const { route, scheme, size } = shot;
							// The page names its scripts and styles by their hash, so its HTML stands for all it shows.
							const key = `${JSON.stringify(SHOTS[size])} ${scheme}\n${readFileSync(join(dist, route, "index.html"), "utf8")}`;
							const hit = await placeCard(
								STORE.dir,
								browser.version(),
								key,
								join(dist, pageShot(route, scheme, size)),
								() =>
									renderCard(
										() => shoot(browser, dist, shot),
										(m) => logger.warn(`${route}: ${m}`)
									)
							);
							if (hit) hits += 1;
						}
					};
					await Promise.all(Array.from({ length: cpuCap() }, worker));
				} finally {
					await browser.close();
				}
				const unmade = todo
					.map((s) => pageShot(s.route, s.scheme, s.size))
					.filter((path) => !existsSync(join(dist, path)));
				if (unmade.length) throw new Error(`pictures that were not taken:\n${unmade.join("\n")}`);
				evict(STORE);
				logger.info(`${todo.length} pictures of full pages (${hits} from the cache)`);
			},
		},
	};
}
