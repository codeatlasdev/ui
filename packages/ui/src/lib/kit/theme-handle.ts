// ─── caThemeHandle — SvelteKit handle hook for FOUC prevention ───────────────
// Injects the theme init script (and brand preset styles) into every SSR or
// prerendered page via transformPageChunk. Works with every adapter because it
// runs inside SvelteKit's render pipeline, not Vite's transformIndexHtml.
//
//   import { sequence } from '@sveltejs/kit/hooks';
//   import { caThemeHandle } from '@codeatlasdev/ui/kit';
//
//   export const handle = sequence(
//     caThemeHandle({
//       presets: [{ id: 'brand', color: '#2563eb' }],
//       defaultPreset: 'brand',
//       defaultScheme: 'system',
//     }),
//   );

import type { sequence } from "@sveltejs/kit/hooks";
import { DEV } from "esm-env";
import { SHELL_SCRIPT_TAG } from "../components/AppShell/shell-script.js";
import { headFirst } from "../integrations/head/head-first.js";
import {
	CA_THEME_MARKER,
	type ThemeOptions,
	themeHead,
} from "../integrations/head/theme-script.js";
import { setThemeDefaults } from "../stores/theme-defaults.js";
import { defineTheme } from "../theme/define.js";
import { allowHash, allowInMeta, inlineHash } from "./csp-hash.js";
import { DEV_STYLES_SCRIPT } from "./dev-styles.js";
import { applyRouteTheme, resolveRouteTheme, type ThemeHandleOptions } from "./theme-route.js";

// `Handle` lives in "@sveltejs/kit" on Kit 2 and in "@sveltejs/kit/hooks" on Kit 3;
// `sequence` is in "/hooks" on both, so derive the type from it.
/** SvelteKit `Handle`, derived once here so Kit 2 and Kit 3 both type-check. */
export type Handle = ReturnType<typeof sequence>;

/** Problems in the final HTML that break mobile layout or accessibility, warned once each in dev. */
const HEAD_CHECKS = [
	{
		missing: (html: string) => !/<meta[^>]+viewport-fit\s*=\s*cover/i.test(html),
		message:
			'the viewport meta has no "viewport-fit=cover", so the --ca-safe-* tokens stay 0 and content sits under the notch and home indicator. Use <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">.',
	},
	{
		missing: (html: string) =>
			/<meta[^>]+name=["']viewport["'][^>]*(user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b)/i.test(
				html
			),
		message:
			"the viewport meta blocks zoom (user-scalable=no or maximum-scale=1). Low-vision users must be able to zoom to 200% (WCAG 1.4.4); iOS input zoom is already prevented by the 16px input floor.",
	},
	{
		missing: (html: string) => !/<html(\s[^>]*)?\slang\s*=/i.test(html),
		message:
			'<html> has no lang attribute. Screen readers and search engines need it (WCAG 3.1.1). Set it in app.html, e.g. <html lang="en">.',
	},
];
const warned = new Set<number>();
/** The init script already in the page: the tag, not the text (a comment or an article can mention its id). */
const INJECTED = new RegExp(`<script\\b[^>]*\\sid=["']${CA_THEME_MARKER}["']`);
const SCRIPT_NONCE = /<script\b[^>]*?\snonce="([A-Za-z0-9+/_=-]+)"/;

/**
 * SvelteKit `Handle` that puts the theme head (brand presets + init script)
 * right after `<head>`, before any stylesheet or script, so the first paint
 * already has the right preset and scheme.
 *
 * Idempotent: skips pages that already contain the init script. With SvelteKit's `csp` in `nonce` mode the
 * script takes the response's nonce, and so does `AppShellLayout`'s stored-layout script; no option.
 *
 * A full-page theme island (a light landing inside a dark app) reaches the browser with its preset,
 * `data-theme-scope` and `dark` class already on `<html>`: declare it with `setRouteTheme(event, …)` in a
 * `load`, or per route group with `{ routes: { "/(marketing)": { preset: "paper", scheme: "light" } } }`.
 */
export function caThemeHandle(
	options: ThemeOptions = {},
	{ routes }: ThemeHandleOptions = {}
): Handle {
	const head = themeHead(options) + (DEV ? DEV_STYLES_SCRIPT : "");
	// The server-side `colorScheme` starts from this theme (#729).
	setThemeDefaults(options);
	const known = defineTheme(options).known;
	return async ({ event, resolve }) => {
		let hash: string | undefined;
		const response = await resolve(event, {
			transformPageChunk: ({ html, done }) => {
				if (done && DEV)
					HEAD_CHECKS.forEach((check, i) => {
						if (warned.has(i) || !check.missing(html)) return;
						warned.add(i);
						console.warn(`[ca-ui] caThemeHandle: ${check.message}`);
					});
				if (!done) return html;
				// Full-page theme island: the preset and scheme go on <html> in the response itself.
				const route = resolveRouteTheme(event, routes);
				let page = route ? applyRouteTheme(html, route, known) : html;
				// Under a nonce CSP SvelteKit stamps its own scripts; ours take the same nonce or the policy blocks them
				// (#2665, and the shell's stored-layout script, #2852).
				const nonce = SCRIPT_NONCE.exec(page)?.[1];
				if (nonce)
					page = page.replace(SHELL_SCRIPT_TAG, `<script nonce="${nonce}" data-ca-shell-script`);

				const finish = (page: string) =>
					INJECTED.test(page)
						? page
						: headFirst(
								page,
								nonce ? head.replace(/<(script|style)\b/g, `<$1 nonce="${nonce}"`) : head
							);
				if (nonce || !page.includes(SHELL_SCRIPT_TAG)) return finish(page);
				// Only a page with the shell's script and no nonce waits for its hash (a promise Kit accepts).
				return inlineHash(page, SHELL_SCRIPT_TAG).then((found) => {
					hash = found;
					return finish(found ? allowInMeta(page, found) : page);
				});
			},
		});
		const policy = hash && response.headers.get("content-security-policy");
		if (policy) response.headers.set("content-security-policy", allowHash(policy, hash as string));
		return response;
	};
}
