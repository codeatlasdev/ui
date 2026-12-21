// The DisplayOptions API besides the component (re-exported by the package root).
export type { DisplaySection } from "./DisplayOptions.svelte";
export {
	type DisplayOptionsState,
	type DisplayScalar,
	type DisplayStorage,
	type DisplayValue,
	type UseDisplayOptionsConfig,
	useDisplayOptions,
} from "./display-options.svelte.js";
export type { DisplayProperties, PropertyVisible } from "./properties.js";
