import { defineGroup } from "../catalog.js";

export const staticSite = defineGroup("staticSite", {
	en: {
		/** Button that opens the mobile navigation of `SiteNav`. */
		menu: "Menu",
		/** Label of `VideoFacade`'s play button, before the title. */
		playVideo: "Play video",
		/** Read after an external link. */
		newTab: "(opens in a new tab)",
		/** Optional field label suffix. */
		optional: "optional",
		/** `footer`: the label of the social links. */
		social: "Social media",
	},
	"pt-BR": {
		menu: "Menu",
		playVideo: "Reproduzir vídeo",
		newTab: "(abre em nova aba)",
		optional: "opcional",
		social: "Redes sociais",
	},
});
