import type { NavItem, NavModule, NavSection } from "./types.js";

/** One screen of the app. `id` defaults to `path`; `path` may hold `:param` segments on a `hidden` screen. */
export type NavScreen<P extends string = string> = Omit<NavItem, "id" | "icon"> & {
	id?: string;
	icon?: NavItem["icon"];
	/** Who may see it: `for({ can })` drops the screen when `can(permission)` is false. */
	permission?: P;
	/** No menu row (an account page, a create form): it still has a title and breadcrumbs. */
	hidden?: boolean;
	/** Title of the record pages below `path` ("Order" for `/orders/42`). */
	detailTitle?: string;
	/** Position on the phone's bottom bar; give the result's `tabs` to `AppShellLayout` `phone`. */
	tab?: number;
};

export interface NavScreenSection<P extends string = string> extends Omit<NavSection, "items"> {
	items: NavScreen<P>[];
}

export type NavTreeModule<P extends string = string> = Omit<
	NavModule,
	"items" | "basePath" | "badge"
> & {
	basePath?: string;
	permission?: P;
	items: (NavScreen<P> | NavScreenSection<P>)[];
};

export interface NavTree<P extends string = string> {
	modules: NavTreeModule<P>[];
	/** Screens outside every module (account, sign-in help). Never in a menu. */
	screens?: NavScreen<P>[];
}

/** What the viewer sees of the tree. */
export interface NavView<P extends string = string> {
	/** For `AppShellLayout` and `CommandPalette` `modules`. */
	modules: NavModule[];
	/** Paths of the screens with a `tab`, in order. */
	tabs: string[];
	/** The screen of `pathname`: the longest path it sits on, and whether it is a record page below it. */
	match(
		pathname: string
	): { screen: NavScreen<P>; module?: NavModule; detail: boolean } | undefined;
	title(pathname: string): string | undefined;
	/** For `Breadcrumb` `items`: module, screen, record. */
	crumbs(pathname: string): { label: string; href?: string }[];
}
