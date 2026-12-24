// What a route holds behind a press, so a clean report does not read as "the whole page is fine" (#2797).
import type { Closed } from "./types.ts";

/** In the page: the tabs not selected and the buttons that say they open a dialog. */
export function closedInPage(): Closed {
	const count = (selector: string) =>
		[...document.querySelectorAll<HTMLElement>(selector)].filter((e) => e.checkVisibility()).length;
	return {
		tabs: count('[role="tab"][aria-selected="false"]'),
		dialogs: count('[aria-haspopup="dialog"][aria-expanded="false"]'),
	};
}

/** One line for a route, the largest count of its visits; nothing when nothing was closed. */
export function unopenedNote(visits: readonly Closed[]): string | undefined {
	const parts = (["tabs", "dialogs"] as const).flatMap((kind) => {
		const n = Math.max(0, ...visits.map((v) => v[kind]));
		return n ? [`${n} ${n === 1 ? kind.slice(0, -1) : kind}`] : [];
	});
	return parts.length
		? `not opened: ${parts.join(", ")}. Only the default state was judged`
		: undefined;
}
