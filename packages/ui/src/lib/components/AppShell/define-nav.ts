import type { NavScreen, NavTree, NavView } from "./define-nav-types.js";
import { isNavSection, type NavItem, type NavModule, trimmed } from "./types.js";

const segments = (path: string) => trimmed(path).split("/");

/** How many segments of `pattern` cover `pathname`, or -1. */
function covers(pattern: string, pathname: string): number {
	const want = segments(pattern);
	const have = segments(pathname);
	if (want.length > have.length) return -1;
	// The root screen is the root only: every path sits below "".
	if (trimmed(pattern) === "" && trimmed(pathname) !== "") return -1;
	return want.every((s, i) => s.startsWith(":") || s === have[i]) ? want.length : -1;
}

/**
 * One list of screens for the rail, panel, phone menu, palette, breadcrumbs and page title.
 *
 * ```ts
 * const nav = defineNav({ modules: [{ id: "sales", label: "Sales", icon: Chart, items: [
 *   { path: "/orders", label: "Orders", icon: Box, permission: "orders", detailTitle: "Order", tab: 1 },
 * ] }] });
 * const view = nav.for({ can, badges: { "/orders": 3 } });
 * // <AppShellLayout modules={view.modules}>, <Breadcrumb items={view.crumbs(pathname)}>
 * ```
 */
export function defineNav<const P extends string = string>(tree: NavTree<P>) {
	return {
		for({
			can = () => true,
			badges = {},
		}: {
			can?: (permission: P) => boolean;
			/** Unread or pending counts by screen path; a module shows the sum of its screens. */
			badges?: Record<string, number>;
		} = {}): NavView<P> {
			const allowed = (x: { permission?: P }) => x.permission === undefined || can(x.permission);
			const screens: { screen: NavScreen<P>; module?: NavModule }[] = [];
			const tabbed: NavScreen<P>[] = [];
			const modules: NavModule[] = [];
			for (const def of tree.modules) {
				if (!allowed(def)) continue;
				const { permission: _, items, basePath, pathPrefixes = [], ...rest } = def;
				const module: NavModule = { ...rest, basePath: basePath ?? "", items: [] };
				const paths: string[] = [];
				let total = 0;
				const row = (screen: NavScreen<P>): NavItem | undefined => {
					if (!allowed(screen)) return;
					screens.push({ screen, module });
					paths.push(screen.path.split("/:")[0]);
					if (screen.hidden) return;
					if (screen.tab !== undefined) tabbed.push(screen);
					const { permission, hidden, detailTitle, tab, id = screen.path, ...item } = screen;
					const badge = badges[screen.path];
					total += badge ?? 0;
					return { ...item, id, icon: item.icon ?? def.icon, badge: badge ?? item.badge };
				};
				for (const entry of items) {
					if ("items" in entry) {
						const rows = entry.items.map(row).filter((i) => i !== undefined);
						if (rows.length) module.items.push({ ...entry, items: rows });
					} else {
						const item = row(entry);
						if (item) module.items.push(item);
					}
				}
				// A module with no row left goes with its screens' menu; their titles stay.
				if (!module.items.length) continue;
				const first = module.items[0];
				module.basePath = basePath ?? (isNavSection(first) ? first.items[0] : first).path;
				module.pathPrefixes = [...pathPrefixes, ...paths];
				if (total) module.badge = total;
				modules.push(module);
			}
			for (const screen of tree.screens ?? []) if (allowed(screen)) screens.push({ screen });
			// On a tie the literal path wins: `/orders/new` over an `/orders/:id` declared before it.
			screens.sort((a, b) => a.screen.path.split(":").length - b.screen.path.split(":").length);

			const match: NavView<P>["match"] = (pathname) => {
				let best: (typeof screens)[number] | undefined;
				let length = 0;
				for (const s of screens) {
					const n = covers(s.screen.path, pathname);
					if (n > length) [best, length] = [s, n];
				}
				return best && { ...best, detail: segments(pathname).length > length };
			};
			return {
				modules,
				tabs: tabbed.sort((a, b) => (a.tab ?? 0) - (b.tab ?? 0)).map((s) => s.path),
				match,
				title(pathname) {
					const hit = match(pathname);
					return hit && ((hit.detail && hit.screen.detailTitle) || hit.screen.label);
				},
				crumbs(pathname) {
					const hit = match(pathname);
					if (!hit) return [];
					const { screen, module, detail } = hit;
					const out: { label: string; href?: string }[] = [];
					const home = module && modules.includes(module) ? module.items[0] : undefined;
					if (module && module.label !== screen.label)
						out.push({
							label: module.label,
							href: home && (isNavSection(home) ? home.items[0] : home).path,
						});
					const below = detail && screen.detailTitle;
					out.push({ label: screen.label, href: below ? screen.path : undefined });
					if (below) out.push({ label: below });
					return out;
				},
			};
		},
	};
}
