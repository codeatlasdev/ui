import type { Locale } from "./catalog.js";
import { useChosenLocale } from "./state.svelte.js";

/**
 * The locale the date and time fields format with: the `locale` prop, else the one the app chose (`I18nProvider`,
 * `setLocale`), else `pt-BR`, what they wrote before 5.3. 6.0 reads the active locale.
 */
export function useDateLocale(prop: () => Locale | undefined): () => Locale {
	const chosen = useChosenLocale();
	return () => prop() ?? (chosen() || "pt-BR");
}
