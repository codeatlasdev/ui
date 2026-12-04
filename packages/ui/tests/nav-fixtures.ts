import { FileText, Folder, Home, Settings, Users } from "@lucide/svelte";
import type { NavItem, NavModule } from "../src/lib/components/AppShell/types";

/** Navigation data the shell and palette harnesses share (one place, so a harness only states what it varies). */
export const dashItem: NavItem = {
	id: "dash",
	label: "Dashboard",
	icon: Home,
	path: "/app/dashboard",
};
export const docsItem: NavItem = {
	id: "docs",
	label: "Documents",
	icon: FileText,
	path: "/app/docs",
};
export const usersItem: NavItem = { id: "usr", label: "Users", icon: Users, path: "/app/users" };

/** The "Application" module (`/app`) over `items`. */
export const appModule = (items: NavModule["items"]): NavModule => ({
	id: "app",
	label: "Application",
	icon: Home,
	basePath: "/app",
	items,
});

export const settingsModule: NavModule = {
	id: "cfg",
	label: "Settings",
	icon: Settings,
	basePath: "/settings",
	items: [
		{ id: "gen", label: "General", icon: Settings, path: "/settings/general" },
		{ id: "sec", label: "Security", icon: Settings, path: "/settings/security" },
	],
};

/** The catch-all "General" module (`/`) with Home and Reports. */
export const generalModule: NavModule = {
	id: "general",
	label: "General",
	icon: Home,
	basePath: "/",
	items: [
		{ id: "home", label: "Home", icon: Home, path: "/" },
		{ id: "reports", label: "Reports", icon: FileText, path: "/reports" },
	],
};

/** A module `/${id}` with one item and a Folder icon: what a test varies is the label and `extra` (fullLabel, shortLabel...). */
export const mod = (id: string, label: string, extra: Partial<NavModule> = {}): NavModule => ({
	id,
	label,
	icon: Folder,
	basePath: `/${id}`,
	items: [{ id: `${id}-i`, label: "Item", icon: Folder, path: `/${id}/a` }],
	...extra,
});
