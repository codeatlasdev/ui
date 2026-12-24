import { describe, expect, it } from "bun:test";
import { shotsToTake } from "../../../../site/scripts/shot-list.ts";
import { HOME_ROUTES } from "../../../../site/src/data/home.ts";
import { ITEMS } from "../../../../site/src/lib/gallery-items.ts";
import { pageShot } from "../../../../site/src/lib/page-shot.ts";

describe("the pictures of full pages (#2800)", () => {
	const routes = ["/templates/admin/sign-in/", "/templates/app/dashboard/"];

	it("takes the picture of a page the gallery does not list, when a page shows it", () => {
		const asked = pageShot("/templates/admin/sign-in/", "dark");
		const { todo } = shotsToTake(routes, [`<img src="${asked}">`]);
		expect(todo).toContainEqual({
			route: "/templates/admin/sign-in/",
			scheme: "dark",
			size: "desk",
		});
	});

	it("takes the phone picture of a listed page no built page names: the card of a phone asks for it", () => {
		// A listed page the home page does not show.
		const route = ITEMS.find((i) => i.route && !HOME_ROUTES.includes(i.route))!.route!;
		const { todo } = shotsToTake([route], []);
		expect(todo).toContainEqual({ route, scheme: "light", size: "phone" });
	});

	it("reports a picture asked for that no page can give", () => {
		const { missing } = shotsToTake(routes, [
			'<img src="/gallery/shots/templates-gone-light.jpg">',
		]);
		expect(missing).toContain("/gallery/shots/templates-gone-light.jpg");
	});
});
