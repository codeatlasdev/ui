// The routes `init --with pwa` writes that take no more than a name: robots.txt, the sitemap and the offline page.
export const ROBOTS_ROUTE = `import type { RequestHandler } from "@sveltejs/kit";
import { robotsTxt } from "@codeatlasdev/ui/seo";

export const prerender = true;

export const GET: RequestHandler = ({ url }) =>
	new Response(robotsTxt({ sitemap: \`\${url.origin}/sitemap.xml\` }), {
		headers: { "content-type": "text/plain; charset=utf-8" },
	});
`;

/** Static pages only (no `[param]` segments; route-group parentheses are dropped, `/offline` is left out): dynamic routes need their own list. */
export const SITEMAP_ROUTE = `import type { RequestHandler } from "@sveltejs/kit";
import { sitemapXml } from "@codeatlasdev/ui/seo";

export const prerender = true;

const pages = Object.keys(import.meta.glob("/src/routes/**/+page.svelte"))
	.map((file) => file.replace("/src/routes", "").replace(/\\/?\\+page\\.svelte$/, ""))
	.filter((path) => !path.includes("["))
	.map((path) => path.replace(/\\/\\([^)]*\\)/g, "") || "/")
	.filter((path) => path !== "/offline");

export const GET: RequestHandler = ({ url }) =>
	new Response(sitemapXml([...new Set(pages)].sort().map((path) => ({ loc: url.origin + path }))), {
		headers: { "content-type": "application/xml" },
	});
`;

export const offlinePage = (messagesSpec: string) => `<script lang="ts">
	import { ErrorPage } from "@codeatlasdev/ui";
	import { m } from "${messagesSpec}";
</script>

<ErrorPage
	status={null}
	title={m.offline.title}
	message={m.offline.body}
	retryLabel={m.offline.retry}
	onretry={() => location.reload()}
	hideActions
/>
`;

export const OFFLINE_PAGE_TS = `export const prerender = true;\n`;
