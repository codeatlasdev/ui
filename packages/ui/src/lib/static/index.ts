// ─── @codeatlasdev/ui/static ──────────────────────────────────────────────────────────────────────────────
// Zero-JavaScript marketing blocks (HTML strings + `styles/static.css`) and the optional DOM helpers that
// enhance them. No Svelte, no framework: an Astro page, a server template or a build script imports it alone.

export {
	type EnhanceFormError,
	type EnhanceFormMessages,
	type EnhanceFormOptions,
	type FieldMessages,
	type ValidityKey,
	enhanceForm,
} from "../forms/enhance-form.js";
export { announce, type Politeness } from "../utils/announce.js";
export { type CardGridOptions, type CardItem, cardGrid } from "./cards.js";
export { type TeamGridOptions, type TeamMember, teamGrid } from "./team.js";
export {
	type ContactCard,
	type ContactCardsOptions,
	contactCards,
	type FaqOptions,
	type FooterOptions,
	faq,
	type GalleryOptions,
	gallery,
	type LogoGridOptions,
	type LogoItem,
	logoGrid,
	siteFooter,
	type VideoFacadeOptions,
	videoFacade,
} from "./blocks.js";
export { enhanceSiteNav, enhanceVideoFacades } from "./enhance.js";
export { actions, type HeroOptions, hero } from "./hero.js";
export {
	type FormFieldOptions,
	formCheckbox,
	formField,
	type StaticFormOptions,
	staticForm,
} from "./form.js";
export { type Rich, raw, type StaticImage, type StaticLink } from "./html.js";
export { type NavGroup, type NavLink, type SiteHeaderOptions, siteHeader } from "./site-nav.js";
