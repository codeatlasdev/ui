/** The pictures of a full page: at a desktop size, saved at three quarters of it, and at a phone size, saved sharp. */
export const SHOTS = {
	desk: { width: 1280, height: 800, scale: 0.75 },
	phone: { width: 390, height: 800, scale: 2 },
} as const;
export type ShotSize = keyof typeof SHOTS;

/** Where the picture of `/templates/app/dashboard/` is, one per scheme. `scripts/page-shots.ts` writes them. */
export const pageShot = (route: string, scheme: "light" | "dark", size: ShotSize = "desk") =>
	`/gallery/shots/${route.replace(/^\/|\/$/g, "").replaceAll("/", "-")}-${scheme}${size === "phone" ? "-phone" : ""}.jpg`;
