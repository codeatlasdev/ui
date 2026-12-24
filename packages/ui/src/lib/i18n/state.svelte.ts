// ─── i18n — built-in UI strings (reactive layer) ─────────────────────────────
//
// `<I18nProvider locale={…}>` (SSR-safe) or `setLocale("pt-BR")` (client only), one lookup shape: `t().<group>.<key>`.
// `en` and `pt-BR` are built in; register any other with `registerLocale`. Component props win over the catalog.

import { getContext, hasContext, setContext } from "svelte";
import { devWarn } from "../utils/dev-warn.js";
import {
	catalogVersion,
	type Group,
	type GroupMessages,
	getGroup,
	type Locale,
	type MessagesOverride,
} from "./catalog.js";

export type { DeepPartial, Group, Locale, Messages, MessagesOverride } from "./catalog.js";
export { defineGroup, getGroup, getLocales, registerLocale } from "./catalog.js";

// ─── Client-global locale (SPA / islands) ────────────────────────────────────

/** `""` until `setLocale`: English words, and the date fields keep `pt-BR` (`useChosenLocale`). */
let current = $state<Locale>("");
let overrides = $state.raw<MessagesOverride | undefined>(undefined);

const isServer = typeof window === "undefined";

/**
 * Sets the UI language for client-only apps. `override` is deep-merged over the locale's catalog;
 * calling `setLocale` again replaces any previous overrides.
 *
 * On the server this is a no-op: module state would be shared by every concurrent request. Wrap the
 * tree in `<I18nProvider locale={…}>` instead (SSR-safe).
 */
export function setLocale(next: Locale, override?: MessagesOverride): void {
	if (isServer) {
		devWarn(
			"set-locale",
			`setLocale("${next}") ignored on the server: it would leak between concurrent requests. Use <I18nProvider locale={…}> in the root layout (migration v2-setlocale-i18nprovider, see MIGRATION.md).`
		);
		return;
	}
	current = next;
	overrides = override;
}

/** Reactive client locale (see `setLocale`). Inside an `I18nProvider` use `useLocale()`. */
export const locale = {
	get value(): Locale {
		return current ? current : "en";
	},
};

// ─── Tree-scoped locale ──────────────────────────────────────────────────────

const KEY = Symbol("ca-ui.i18n");

interface I18nScope {
	readonly locale: Locale;
	readonly messages: MessagesOverride | undefined;
}

/** Used by `I18nProvider`; `get` is a getter so prop changes stay reactive. */
export function provideI18n(get: () => { locale: Locale; messages?: MessagesOverride }): void {
	setContext<I18nScope>(KEY, {
		get locale() {
			return get().locale;
		},
		get messages() {
			return get().messages;
		},
	});
}

/** Active locale for the component being initialised (provider first, client-global otherwise). */
export function useLocale(): () => Locale {
	const scope = hasContext(KEY) ? getContext<I18nScope>(KEY) : undefined;
	return () => (scope ? scope.locale : current || "en");
}

/** The locale the app chose (`I18nProvider`, `setLocale`); `""` while it chose none. */
export function useChosenLocale(): () => Locale {
	const scope = hasContext(KEY) ? getContext<I18nScope>(KEY) : undefined;
	return () => (scope ? scope.locale : current);
}

/** Messages of the given groups, keyed by group id: `useMessages(button, spinner)` → `{ button, spinner }`. */
export type MessagesOf<G extends readonly Group[]> = {
	[K in G[number] as K["id"]]: GroupMessages<K>;
};

/**
 * Message accessor for the component being initialised, limited to the groups it reads (so the
 * bundle ships only those). Call it at the top level of `<script>` (it reads Svelte context), then
 * use `t().group.key` anywhere, including `$derived` and markup.
 *
 *   const t = useMessages(button, spinner);
 *   t().button.loaded
 */
export function useMessages<const G extends readonly Group[]>(...groups: G): () => MessagesOf<G> {
	const scope = hasContext(KEY) ? getContext<I18nScope>(KEY) : undefined;
	// One composite per (locale, overrides, registry version): `t()` is read many times per render
	// and `$derived`s compare it by identity.
	let key: [Locale, MessagesOverride | undefined, number] | undefined;
	let cached: MessagesOf<G>;
	return () => {
		const id = scope ? scope.locale : current;
		const over = scope ? scope.messages : overrides;
		const v = catalogVersion();
		if (!key || key[0] !== id || key[1] !== over || key[2] !== v) {
			key = [id, over, v];
			cached = Object.fromEntries(
				groups.map((g) => [g.id, getGroup(g, id, over)])
			) as MessagesOf<G>;
		}
		return cached;
	};
}
