// GET /changelog.json -> every release as data, newest first:
// { releases: [{ version, id, date, channel, url, npm, html, thanks, headline?, post? }] }; `html` is the full post when the
// release has one (`headline` and `post`, its page, are set then). Same source and cache as the page.
import { type ChangelogEnv, edgeHeaders, renderedReleases } from "./_lib/edge";

export const onRequestGet: PagesFunction<ChangelogEnv> = async ({ request, env }) => {
	try {
		const { releases, stale } = await renderedReleases(request, env);
		return Response.json(
			{ releases },
			{ headers: edgeHeaders({ "access-control-allow-origin": "*" }, stale) }
		);
	} catch (err) {
		return Response.json(
			{ error: "changelog_unavailable", detail: String(err) },
			{ status: 502, headers: { "cache-control": "no-store" } }
		);
	}
};

// HEAD answers like GET (Pages routes methods separately); the body is dropped by the runtime.
export const onRequestHead = onRequestGet;
