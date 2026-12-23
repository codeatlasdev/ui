/** The picture of a full page: the page at a desktop size, saved at three quarters of it. */
export const PAGE_SHOT = { width: 1280, height: 800, scale: 0.75 };

/** Where the picture of `/templates/app/dashboard/` is, one per scheme. `scripts/page-shots.ts` writes them. */
export const pageShot = (route: string, scheme: "light" | "dark") =>
	`/gallery/shots/${route.replace(/^\/|\/$/g, "").replaceAll("/", "-")}-${scheme}.jpg`;
