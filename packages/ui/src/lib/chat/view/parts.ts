// Every part the chat loads on demand. One instance each: loaded once for the whole page.
import { lazy } from "./lazy.svelte.js";

export const threadPanel = lazy(() => import("./lazy/ThreadPanel.svelte"));
export const findPanel = lazy(() => import("./lazy/Find.svelte"));
export const turnEditor = lazy(() => import("./lazy/TurnEditor.svelte"));
export const approvalFields = lazy(() => import("./lazy/ApprovalFields.svelte"));
export const imageViewer = lazy(() => import("./lazy/ImageViewer.svelte"));
export const resultPanel = lazy(() => import("./lazy/ResultPanel.svelte"));
export const undoOffer = lazy(() => import("./lazy/UndoOffer.svelte"));
