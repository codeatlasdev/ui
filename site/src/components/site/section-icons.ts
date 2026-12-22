import type { DocsSection } from "@codeatlasdev/ui";
import {
	Blocks,
	Bot,
	BookOpen,
	History,
	LayoutTemplate,
	Palette,
	SwatchBook,
} from "@lucide/svelte";

const ICONS: Record<string, DocsSection["icon"]> = {
	docs: BookOpen,
	agents: Bot,
	gallery: Blocks,
	styles: SwatchBook,
	templates: LayoutTemplate,
	theme: Palette,
	changelog: History,
};

/** The sections with their icons: a component cannot cross from an `.astro` page into an island, so each island adds them. */
export const withIcons = (sections: DocsSection[]): DocsSection[] =>
	sections.map((s) => ({ ...s, icon: ICONS[s.id] }));
