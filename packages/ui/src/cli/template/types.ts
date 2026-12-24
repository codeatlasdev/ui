// `dist/templates.json`: written by scripts/templates.ts from the screens of the site, read by `codeatlas-ui template`.
export interface TemplateRoute {
	/** The address in the reader's app without slashes at the ends: `app/users`. */
	path: string;
	/** The component the page renders, in the template's folder. */
	component: string;
	/** The component takes the current path, to mark the open item of its navigation. */
	pathname: boolean;
	title: string;
}

/** The file itself: screens share most of their files, so each text is kept once and named by its index. */
export interface TemplateCatalog {
	sources: string[];
	templates: Template[];
}

export interface Template {
	name: string;
	title: string;
	about: string;
	/** Its page on the site. */
	page: string;
	routes: TemplateRoute[];
	/** Path inside the template's folder to its index in `sources`. */
	files: Record<string, number>;
	packages: string[];
	/** Templates whose addresses these screens link to. */
	links: string[];
}
