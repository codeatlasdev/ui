import type { CatTone } from "../../theme/cat-tones.js";
import type { IconSource } from "../../types.js";

/** The icon a page opens with, before its title: the kind of thing the page is about, in its colour. */
export interface PageIconProps {
	/** Icon in a decorative tile before the title. Below 900px in an app shell it goes with the title, which the bar shows. */
	icon?: IconSource;
	/** Colour of the tile: the module's own (`cat-1` to `cat-8`), the same as its `NavModule.tone`. Default: the brand. */
	tone?: CatTone;
}
