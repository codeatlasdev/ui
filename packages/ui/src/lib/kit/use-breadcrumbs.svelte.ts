// ─── useBreadcrumbs — SvelteKit-aware breadcrumb state ─────────────────────────

import { toStore } from "svelte/store";
// $app/state works on Kit >=2.12 and Kit 3 ($app/stores was removed in Kit 3).
import { page } from "$app/state";
import type { BreadcrumbItem } from "../components/Breadcrumb/Breadcrumb.svelte";
import { breadcrumb } from "../i18n/groups/breadcrumb.js";
import { useMessages } from "../i18n/state.svelte.js";
import type { Routes } from "../utils/routes.js";

/**
 * Returns a reactive `BreadcrumbItem[]` derived from the current SvelteKit
 * route path. Mount `<Breadcrumb items={breadcrumbs} />` in your layout.
 *
 * With a route registry (`defineRoutes`) the trail is the route's ancestors by their registered `title`,
 * from the top down, and a changed title changes the breadcrumb.
 *
 * @example
 * ```svelte
 * <script>
 *   import { useBreadcrumbs } from '@codeatlasdev/ui/kit';
 *   import { Breadcrumb } from '@codeatlasdev/ui';
 *   const breadcrumbs = useBreadcrumbs();
 * </script>
 * <Breadcrumb items={$breadcrumbs} />
 * ```
 */
export function useBreadcrumbs(routes?: Routes) {
	const t = useMessages(breadcrumb);
	return toStore(() => {
		if (routes) {
			const trail = routes.trail(page.url.pathname);
			return trail.map(({ path, title }, i) => ({
				label: title,
				href: i < trail.length - 1 ? path : undefined,
			}));
		}
		const segments = page.url.pathname.split("/").filter(Boolean);
		const items: BreadcrumbItem[] = [
			{ label: t().breadcrumb.home, href: "/" },
			...segments.map((seg, i) => ({
				label: seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
				href: i < segments.length - 1 ? `/${segments.slice(0, i + 1).join("/")}` : undefined,
			})),
		];
		return items;
	});
}
