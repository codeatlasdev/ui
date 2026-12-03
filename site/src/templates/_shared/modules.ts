import type { NavModule } from "@codeatlasdev/ui";
import {
	Activity,
	BarChart2,
	CreditCard,
	House,
	Package,
	Settings,
	UserRound,
	Users,
} from "@lucide/svelte";

/**
 * Navigation shared by the admin and app templates; `base` is the route prefix. Four destinations, so the phone's
 * bottom bar has a tab for each and the desktop rail a module for each: Home, People, Insights, Settings.
 */
export function appModules(base: string, opts: { products?: boolean } = {}): NavModule[] {
	return [
		{
			id: "home",
			label: "Home",
			icon: House,
			basePath: `${base}/dashboard`,
			items: [{ id: "dashboard", label: "Dashboard", icon: House, path: `${base}/dashboard/` }],
		},
		{
			id: "people",
			label: opts.products ? "Catalog" : "People",
			icon: Users,
			basePath: `${base}/users`,
			pathPrefixes: [`${base}/products`],
			items: [
				{ id: "users", label: "Users", icon: Users, path: `${base}/users/` },
				...(opts.products
					? [{ id: "products", label: "Products", icon: Package, path: `${base}/products/` }]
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
				{ id: "settings", label: "Workspace", icon: Settings, path: `${base}/settings/` },
				{ id: "billing", label: "Billing", icon: CreditCard, path: `${base}/billing/` },
				{ id: "profile", label: "My profile", icon: UserRound, path: `${base}/profile/` },
			],
		},
	];
}
