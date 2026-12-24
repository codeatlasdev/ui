// The block list of `EmailBuilder` loads after its settings and preview: the entry pays nothing for it.
import { lazy } from "../chat/view/lazy.svelte.js";

export const blockEditor = lazy(() => import("../content/BlockEditor.svelte"));
