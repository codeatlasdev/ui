// HTML of the changelog article, shared by the static build (offline fallback) and the edge function so both render
// the same markup. Only public `ca-*` classes and `data-*` attributes of @codeatlasdev/ui are used; the page chrome
// (header, nav, search, theme) is the package's DocsShell around it.
import type { Channel, RenderedRelease } from "./changelog";

const esc = (s: string) =>
	s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const fmtDate = (iso: string) =>
	iso
		? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
				year: "numeric",
				month: "long",
				day: "numeric",
				timeZone: "UTC",
			})
		: "";

const CHIP: Record<string, string> = {
	latest: "brand",
	alpha: "warning",
	beta: "info",
	rc: "info",
};

/** The channel badge: `latest` for a stable release, the prerelease id otherwise. Its styles are on the page because ReleaseCard.astro uses `Chip`. */
export const channelBadge = (c: Channel) =>
	`<span class="ca-chip ca-chip--sm ca-chip--${CHIP[c] ?? "info"}"><span class="ca-chip__label">${esc(c)}</span></span>`;

export interface BodyOpts {
	/** GitHub could not be reached; this is the last good copy */
	stale: boolean;
	/** Rendered at build time from the checkout, not from the latest release */
	fallback?: boolean;
	/** Versions with a page of their own, `/changelog/<version>/`: a row that links there, without the notes */
	pages?: ReadonlySet<string>;
}

/** The versions `html`, the built index, links to: a release cut after the last deploy is not among them. */
export const versionPages = (html: string): ReadonlySet<string> =>
	new Set([...html.matchAll(/href="\/changelog\/(\d[\w.-]*)\/"/g)].map((m) => m[1] as string));

/** The special thanks every release closes with (identical across releases): shown once, in the footer, from the newest release that has it. */
export const thanksOf = (releases: RenderedRelease[]) =>
	releases.find((r) => r.thanks)?.thanks ?? "";

/** The inside of `<div class="ca-prose" data-changelog>`: one `<section>` per version in a grid, newest first, then the thanks footer. */
export function changelogBody(releases: RenderedRelease[], o: BodyOpts): string {
	const note = o.stale
		? `<div class="ca-callout" role="status"><p>GitHub is unreachable right now, so this is the last copy we fetched. It refreshes by itself.</p></div>`
		: "";
	// npm's `latest` is one version: the newest stable one. The ones before it wear no badge.
	const latest = releases.find((r) => r.channel === "latest");
	const badge = (r: RenderedRelease) =>
		r.channel !== "latest" || r === latest ? ` ${channelBadge(r.channel)}` : "";
	const sections = releases
		.map(
			(r) =>
				`<section id="${r.id}" class="ca-release" data-version="${esc(r.version)}" data-channel="${esc(r.channel)}" aria-labelledby="${r.id}-h">` +
				`<h2 id="${r.id}-h"><a href="${o.pages?.has(r.version) ? `/changelog/${r.version}/` : `#${r.id}`}">${esc(r.version)}</a>${badge(r)}</h2>` +
				`<p class="ca-release__meta">${r.date ? `<time datetime="${r.date}">${fmtDate(r.date)}</time>` : ""}` +
				`<a href="${esc(r.npm)}" rel="noopener noreferrer">npm</a>` +
				`<a href="${esc(r.url)}" rel="noopener noreferrer">GitHub release</a></p>` +
				`${o.pages?.has(r.version) ? "" : r.html}</section>`
		)
		.join("\n");
	const thanks = thanksOf(releases);
	const foot = thanks
		? `<footer class="ca-release-thanks"><h2 id="special-thanks">Special thanks</h2><p>${esc(thanks)}</p></footer>`
		: "";
	return `${note}<div data-releases>${sections}</div>\n${foot}`;
}
