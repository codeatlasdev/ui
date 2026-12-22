import type { DocsSection } from "@codeatlasdev/ui";
import { Blocks, Bot, BookOpen, LayoutTemplate, Palette, Rocket } from "@lucide/svelte";

const ICONS: Record<string, DocsSection["icon"]> = {
	start: Rocket,
	docs: BookOpen,
	agents: Bot,
	gallery: Blocks,
	templates: LayoutTemplate,
	theme: Palette,
};

/** The sections with their icons: a component cannot cross from an `.astro` page into an island, so each island adds them. */
export const withIcons = (sections: DocsSection[]): DocsSection[] =>
	sections.map((s) => ({ ...s, icon: ICONS[s.id] }));
