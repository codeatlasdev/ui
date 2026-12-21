// ─── Team grid: zero-JavaScript HTML strings (see `blocks.ts`) ──────────────────────────────────────────

import { escapeHtml } from "../utils/html.js";
import { type Common, cx, heading, level, words } from "./common.js";
import { anchor, el, img, type Rich, rich, type StaticImage, type StaticLink } from "./html.js";

export interface TeamMember {
	name: string;
	role?: string;
	city?: string;
	photo?: StaticImage;
	/** Socials or a mail address: `{ label: "LinkedIn", href }`. The label is the accessible name. */
	links?: StaticLink[];
	/** More about the person (text or trusted markup): the card opens it in a native popover (Esc closes it, no script). */
	detail?: Rich;
}

export interface TeamGridOptions extends Common {
	members: TeamMember[];
	/**
	 * `polaroid`: each photo in a paper frame with the name and `city` written below, tilted and scattered from
	 * 900px, a strip that scrolls sideways below. One card's tilt is `--ca-mk-team-tilt` on its
	 * `.ca-mk-member:nth-child(n)`.
	 */
	variant?: "default" | "polaroid";
	headingLevel?: number;
	/** Prefix of the popover ids (`<id>-<n>`). Set it when a page has two team grids with details. Default `ca-mk-team`. */
	id?: string;
}

export function teamGrid(o: TeamGridOptions): string {
	const nt = words(o.locale).newTab;
	const lvl = level(o.headingLevel, 3);
	const base = o.id ?? "ca-mk-team";
	const member = (m: TeamMember, n: number) => {
		const pid = escapeHtml(`${base}-${n}`);
		const role = m.role ? `<p class="ca-mk-member__role">${escapeHtml(m.role)}</p>` : "";
		const name = m.detail
			? `<button class="ca-mk-member__more" type="button" popovertarget="${pid}">${escapeHtml(m.name)}</button>`
			: escapeHtml(m.name);
		const pop = m.detail
			? `<div class="ca-mk-pop" id="${pid}" popover role="dialog" aria-labelledby="${pid}-name">${
					m.photo ? img({ ...m.photo, alt: "" }, "ca-mk-pop__photo") : ""
				}<h${lvl} class="ca-mk-pop__name" id="${pid}-name">${escapeHtml(m.name)}</h${lvl}>${role}<div class="ca-mk-pop__detail">${rich(m.detail)}</div></div>`
			: "";
		return `<li class="ca-mk-member">${m.photo ? img({ alt: m.name, ...m.photo }, "ca-mk-member__photo") : ""}${heading(
			lvl,
			"ca-mk-member__name",
			name
		)}${role}${m.city ? `<p class="ca-mk-member__city">${escapeHtml(m.city)}</p>` : ""}${
			m.links?.length
				? `<ul class="ca-mk-member__links">${m.links.map((l) => `<li>${anchor(l, "ca-mk-member__link", nt)}</li>`).join("")}</ul>`
				: ""
		}${pop}</li>`;
	};
	return el(
		"ul",
		cx("ca-mk-team", o.class),
		{ "data-variant": o.variant },
		o.members.map(member).join("")
	);
}
