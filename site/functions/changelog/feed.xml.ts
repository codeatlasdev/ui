// GET /changelog/feed.xml -> Atom feed of the releases, from the same source and cache as the page. A release that has a
// post carries the full post in its entry; the others carry the GitHub release body.
import { atomFeed } from "../_lib/changelog";
import { type ChangelogEnv, edgeHeaders, renderedReleases } from "../_lib/edge";

export const onRequestGet: PagesFunction<ChangelogEnv> = async ({ request, env }) => {
	try {
		const { releases, stale } = await renderedReleases(request, env);
		return new Response(atomFeed(releases), {
			headers: edgeHeaders({ "content-type": "application/atom+xml; charset=utf-8" }, stale),
		});
	} catch (err) {
		return new Response(`changelog unavailable: ${String(err)}`, {
			status: 502,
			headers: { "cache-control": "no-store", "content-type": "text/plain; charset=utf-8" },
		});
	}
};

export const onRequestHead = onRequestGet;
