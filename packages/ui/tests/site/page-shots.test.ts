import { describe, expect, it } from "bun:test";
import { shotsToTake } from "../../../../site/scripts/shot-list.ts";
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

	it("reports a picture asked for that no page can give", () => {
		const { missing } = shotsToTake(routes, [
			'<img src="/gallery/shots/templates-gone-light.jpg">',
		]);
		expect(missing).toContain("/gallery/shots/templates-gone-light.jpg");
	});
});
