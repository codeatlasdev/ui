// What every static block shares: the options all of them take, the built-in words in the page's language, the
// class list and the heading. One module so `static`, `static/sections`, the form and the site header agree.

import { getGroup } from "../i18n/catalog.js";
import { staticSite } from "../i18n/groups/staticSite.js";
import { clamp } from "../utils/math.js";

/** The options every block takes. */
export interface Common {
	/** Language of the built-in words. Default `en`. */
	locale?: string;
	/** Extra class on the root. */
	class?: string;
}

/** The built-in words of the static blocks, in `locale` (default `en`). */
export const words = (locale: string | undefined) => getGroup(staticSite, locale ?? "en");

/** The class names that are set, space separated. */
export const cx = (...c: (string | undefined)[]) => c.filter(Boolean).join(" ");

export const heading = (level: number, cls: string, inner: string) =>
	`<h${level} class="${cls}">${inner}</h${level}>`;

/** A heading level from 1 to 6, `d` when none is given. */
export const level = (n: number | undefined, d: number): number => clamp(n ?? d, 1, 6);
