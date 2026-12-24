// Which pictures of full pages a build takes (page-shots.ts).
import { HOME_ROUTES } from "../src/data/home.ts";
import { ITEMS } from "../src/lib/gallery-items.ts";
import { pageShot, type ShotSize, SHOTS } from "../src/lib/page-shot.ts";

export interface Shot {
	route: string;
	scheme: "light" | "dark";
	size: ShotSize;
}

const SCHEMES = ["light", "dark"] as const;
const shots = (routes: string[], size: ShotSize): Shot[] =>
	routes.flatMap((route) => SCHEMES.map((scheme) => ({ route, scheme, size })));

/**
 * The pictures to take: of the gallery's pages, of the home page's products, and every other one a built page shows
 * (`/templates/` also shows screens the gallery does not list). `missing` are the ones asked for that no page of
 * `routes` can be photographed for.
 */
export function shotsToTake(routes: string[], html: Iterable<string>) {
	const known = new Map<string, Shot>();
	for (const size of Object.keys(SHOTS) as ShotSize[])
		for (const shot of shots(routes, size))
			known.set(pageShot(shot.route, shot.scheme, size), shot);
	const listed = ITEMS.flatMap(({ route }) => route ?? []);
	const wanted = new Set(
		[
			...shots(listed, "desk"),
			// The gallery's cards on a phone, most of which no built page names: they are drawn by script.
			...shots(listed, "phone"),
			...shots(HOME_ROUTES, "phone"),
		].map((s) => pageShot(s.route, s.scheme, s.size))
	);
	for (const page of html)
		for (const [asked] of page.matchAll(/\/gallery\/shots\/[\w-]+\.jpg/g)) wanted.add(asked);
	const todo: Shot[] = [];
	const missing: string[] = [];
	for (const path of wanted) {
		const shot = known.get(path);
		if (shot) todo.push(shot);
		else missing.push(path);
	}
	return { todo, missing };
}
