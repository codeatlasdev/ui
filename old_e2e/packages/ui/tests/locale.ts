import { afterAll, beforeAll } from "vitest";
import { setLocale } from "../src/lib/i18n/index.js";

/** The enclosing file asserts the Portuguese wording of the catalog: pt-BR for its tests, English again after. */
export function usePortuguese() {
	beforeAll(() => setLocale("pt-BR"));
	afterAll(() => setLocale("en"));
}
