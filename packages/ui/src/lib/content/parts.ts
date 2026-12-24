// The parts of the block editors that load on first use: a document without their fields pays nothing.
import { lazy } from "../chat/view/lazy.svelte.js";

export const variableField = lazy(() => import("./VariableField.svelte"));
export const issueList = lazy(() => import("./IssueList.svelte"));
export const imageField = lazy(() => import("./ImageField.svelte"));
