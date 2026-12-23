import { devWarn } from "../../utils/dev-warn.js";
import { findActiveItem } from "./nav-tree.js";
import {
	firstModulePath,
	isNavSection,
	matchModuleIndex,
	type NavItem,
	type NavModule,
	type NavMoreGroup,
	trimmed,
} from "./types.js";

/** Options of `phoneTabs`. */
export interface PhoneTabs {
	/** The tabs, in bar order: a module `id`, or the `path` of one screen. */
	tabs: string[];
	/**
	 * What "More" lists: every other screen grouped by module (`'screens'`, needs `moreSheet={NavMoreSheet}`), or the
	 * modules that are not tabs. @default 'screens'
	 */
	more?: "screens" | "modules";
	/** Paths "More" leaves out (a screen the phone header already links to). */
	exclude?: string[];
}

/** The bottom bar of one route. */
export interface PhoneBar {
	/** What `BottomNav` takes. */
	bar: {
		/** The bar's modules, then "More" or the modules that are not tabs. */
		modules: NavModule[];
		tabs: string[];
		groups?: NavMoreGroup[];
		/** The current entry of `modules`, -1 when the desktop marks nothing either. */
		activeIndex: number;
	};
	/** `pathname` is no tab's own page: the phone header can offer Back. */
	pushed: boolean;
}

/** `AppShellLayout` `phone`, built by `phoneTabs`. `hasSheet`: the shell got a `moreSheet`, which can list screens. */
export type PhoneNav = (modules: NavModule[], pathname: string, hasSheet: boolean) => PhoneBar;

const MORE_ID = "ca-phone-more";

const leaves = (mod: NavModule): NavItem[] =>
	mod.items.flatMap((entry) => (isNavSection(entry) ? entry.items : [entry]));

/**
 * The bottom bar and its "More" from the same `modules` as the desktop:
 * `<AppShellLayout phone={phoneTabs({ tabs: ["/", "sales"] })} moreSheet={NavMoreSheet}>`.
 */
export function phoneTabs({ tabs, more = "screens", exclude = [] }: PhoneTabs): PhoneNav {
	return (modules, pathname, hasSheet) => {
		// The built-in "More" dialog draws modules only.
		const screens = more === "screens" && hasSheet;
		if (more === "screens" && !hasSheet)
			devWarn(
				"shell-phone-more",
				'AppShellLayout phone lists the modules, not the screens, under "More": pass moreSheet={NavMoreSheet}, or phoneTabs({ more: "modules" })'
			);
		const own = tabs.flatMap((id): NavModule[] => {
			const mod = modules.find((m) => m.id === id);
			if (mod) return [mod];
			const item = modules.flatMap(leaves).find((i) => i.path === id);
			if (!item) return [];
			const { label, icon, path, badge, badgeLabel, badgeTone } = item;
			return [{ id, label, icon, basePath: path, items: [item], badge, badgeLabel, badgeTone }];
		});
		const ids = own.map((m) => m.id);
		const bar: PhoneBar["bar"] = { modules: own, tabs: ids, activeIndex: -1 };
		let listed: { mod: NavModule; items: NavItem[] }[] = [];
		if (!screens) bar.modules = [...own, ...modules.filter((m) => !ids.includes(m.id))];
		else {
			// The screen a tab opens is on the bar already.
			const skip = new Set([...exclude, ...own.map(firstModulePath)]);
			listed = modules
				.map((mod) => ({ mod, items: leaves(mod).filter((item) => !skip.has(item.path)) }))
				.filter((g) => g.items.length);
		}
		if (listed.length) {
			bar.groups = listed.map(({ mod, items }) => ({
				title: mod.label,
				rows: items.map((item) => ({
					label: item.label,
					href: item.path,
					icon: item.icon,
					description: item.description,
					badge: item.badge || undefined,
					badgeLabel: item.badgeLabel,
					badgeTone: item.badgeTone,
				})),
			}));
			// A module tab shows its own screens' counts: "More" counts the others.
			const badged = listed
				.filter((g) => !ids.includes(g.mod.id))
				.flatMap((g) => g.items)
				.filter((i) => i.badge);
			bar.modules = [
				...own,
				{
					id: MORE_ID,
					// `BottomNav` writes the tab's own label.
					label: "",
					icon: listed[0].items[0].icon,
					basePath: "",
					items: [],
					badge: badged.reduce((n, i) => n + (i.badge ?? 0), 0) || undefined,
					badgeLabel: badged[0]?.badgeLabel,
					badgeTone: badged[0]?.badgeTone,
				},
			];
		}

		// The same module the desktop rail marks, or the screen's own tab.
		const mod = modules[matchModuleIndex(modules, pathname)];
		if (mod) {
			const screen = findActiveItem(mod.items, pathname)?.path;
			const holders = [screen, mod.id, listed.some((g) => g.mod === mod) ? MORE_ID : undefined];
			// Its only screens are tabs of their own: the first of them.
			holders.push(leaves(mod).find((i) => ids.includes(i.path))?.path);
			const id = holders.find((h) => bar.modules.some((m) => m.id === h));
			bar.activeIndex = bar.modules.findIndex((m) => m.id === id);
		}
		const here = trimmed(pathname);
		return { bar, pushed: !!here && !own.some((m) => trimmed(firstModulePath(m)) === here) };
	};
}
