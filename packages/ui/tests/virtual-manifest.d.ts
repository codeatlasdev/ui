/** `virtual:ca-manifest` (vite.config.ts): the components of every entry point, from the manifest builder. */
declare module "virtual:ca-manifest" {
	const components: {
		name: string;
		/** Import specifier, e.g. `@codeatlasdev/ui/charts`. */
		import: string;
		/** Source file relative to `src/lib`. */
		source: string;
		/** Elements the rest props end on; `null` when the component takes none. */
		rest: string[] | null;
		/** Required props (no default) with their written type, snippets apart. */
		required: { name: string; type: string }[];
		/** Required snippet props. */
		snippets: string[];
	}[];
	export default components;
}
