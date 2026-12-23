import type { NavModule } from "@codeatlasdev/ui";
import {
	Activity,
	BarChart2,
	Bean,
	Coffee,
	CreditCard,
	House,
	Settings,
	Store,
	UserRound,
} from "@lucide/svelte";

/**
 * Torra's navigation, shared by the admin and app templates; `base` is the route prefix. Four destinations, so the
 * phone's bottom bar has a tab for each and the desktop rail a module for each: Today, Trade, Insights, Settings.
 */
export function appModules(base: string, opts: { products?: boolean } = {}): NavModule[] {
	return [
		{
			id: "home",
			label: "Today",
			icon: House,
			basePath: `${base}/dashboard`,
			items: [{ id: "dashboard", label: "Today", icon: House, path: `${base}/dashboard/` }],
		},
		{
			id: "trade",
			label: opts.products ? "Trade" : "Cafes",
			icon: Store,
			basePath: `${base}/users`,
			pathPrefixes: [`${base}/products`],
			items: [
				{ id: "users", label: "Cafes", icon: Store, path: `${base}/users/` },
				...(opts.products
					? [{ id: "products", label: "Coffees", icon: Bean, path: `${base}/products/` }]
					: []),
			],
		},
		{
			id: "insights",
			label: "Insights",
			icon: BarChart2,
			basePath: `${base}/reports`,
			pathPrefixes: [`${base}/activity`],
			items: [
				{ id: "reports", label: "Reports", icon: BarChart2, path: `${base}/reports/` },
				{ id: "activity", label: "Activity", icon: Activity, path: `${base}/activity/` },
			],
		},
		{
			id: "settings",
			label: "Settings",
			icon: Settings,
			basePath: `${base}/settings`,
			pathPrefixes: [`${base}/billing`, `${base}/profile`],
			items: [
				{ id: "settings", label: "Roastery", icon: Coffee, path: `${base}/settings/` },
				{ id: "billing", label: "Money in", icon: CreditCard, path: `${base}/billing/` },
				{ id: "profile", label: "My profile", icon: UserRound, path: `${base}/profile/` },
			],
		},
	];
}
