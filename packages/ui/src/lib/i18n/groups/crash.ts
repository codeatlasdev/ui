import { defineGroup } from "../catalog.js";

/** The static fallback of `CrashBoundary`: the shell carries it, so it is two strings. */
export const crash = defineGroup("crash", {
	en: { message: "This screen stopped working.", retry: "Try again" },
	"pt-BR": { message: "Esta tela parou de funcionar.", retry: "Tentar de novo" },
});
