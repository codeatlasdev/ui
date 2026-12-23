// Astro integration: after the static build, takes the pictures that stand for the full pages in /gallery/ and /templates/.
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { type Browser, chromium } from "@playwright/test";
import type { AstroIntegration } from "astro";
import { evict, STORES, type Store } from "../../scripts/lib/caches.ts";
import { cpuCap } from "../../scripts/lib/cpu-cap.ts";
import { ITEMS } from "../src/lib/gallery-items.ts";
import { PAGE_SHOT, pageShot } from "../src/lib/page-shot.ts";
import { DEMO_EMAIL, DEMO_USER_KEY, demoUser } from "../src/templates/_shared/auth.ts";
import { placeCard, renderCard } from "./og-cache.ts";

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

/** One page in one scheme. Every request is answered from `dist`: nothing leaves the machine. */
async function shoot(browser: Browser, dist: string, route: string, scheme: "light" | "dark") {
	const context = await browser.newContext({
		viewport: { width: PAGE_SHOT.width, height: PAGE_SHOT.height },
		deviceScaleFactor: PAGE_SHOT.scale,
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
		// The admin pages are shown signed in, with the account their sign-in page offers.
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
				const todo = ITEMS.flatMap(({ route }) =>
					route ? (["light", "dark"] as const).map((scheme) => ({ route, scheme })) : []
				);
				const browser = await chromium.launch();
				let hits = 0;
				try {
					let next = 0;
					const worker = async () => {
						for (let shot = todo[next++]; shot; shot = todo[next++]) {
							const { route, scheme } = shot;
							// The page names its scripts and styles by their hash, so its HTML stands for all it shows.
							const key = `${JSON.stringify(PAGE_SHOT)} ${scheme}\n${readFileSync(join(dist, route, "index.html"), "utf8")}`;
							const hit = await placeCard(
								STORE.dir,
								browser.version(),
								key,
								join(dist, pageShot(route, scheme)),
								() =>
									renderCard(
										() => shoot(browser, dist, route, scheme),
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
				evict(STORE);
				logger.info(`${todo.length} pictures of full pages (${hits} from the cache)`);
			},
		},
	};
}
