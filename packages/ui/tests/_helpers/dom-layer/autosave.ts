/** What every `onsave` field (TextField, Select, Switch) shows, read from the page the way a person or a screen reader would. */
import { expect } from "bun:test";
import type { Rendered } from "./render.svelte.ts";

/** The root's `data-autosave`: idle, saving, saved or error. */
export const autosaveState = (screen: Rendered) =>
	screen.container.querySelector("[data-autosave]")?.getAttribute("data-autosave");

/** A cancelled save leaves nothing behind: idle, no alert, no Try again. */
export function expectNoStatus(screen: Rendered) {
	expect(autosaveState(screen)).toBe("idle");
	expect(screen.queryByRole("alert")).toBeNull();
	expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
}
