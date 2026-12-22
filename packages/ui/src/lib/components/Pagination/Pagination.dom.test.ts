import { afterEach, describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../../i18n/state.svelte.ts";
import Pagination from "./Pagination.svelte";

afterEach(() => setLocale("en"));

describe("Pagination in the app's language (#2296)", () => {
	it("names each page, and the current one, in the locale", async () => {
		setLocale("pt-BR");
		const { container, getByRole } = render(Pagination, { page: 2, count: 30, perPage: 10 });
		expect(getByRole("button", { name: "Página 2" }).getAttribute("aria-current")).toBe("page");
		expect(container.querySelector("[aria-label^='Page ']")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
