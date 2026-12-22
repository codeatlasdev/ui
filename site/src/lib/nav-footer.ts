import { NPM_URL, REPO_URL } from "../../../packages/ui/src/cli/agent-guide.ts";
import { DESTINATIONS, type Destination } from "./nav.ts";

interface FooterLink {
	label: string;
	href: string;
}
const link = (id: (typeof DESTINATIONS)[number]["id"]): FooterLink => {
	const { label, href } = DESTINATIONS.find((d) => d.id === id) as Destination;
	return { label, href };
};

/** The footer, by what a visitor wants from it. */
export const FOOTER: { label: string; links: FooterLink[] }[] = [
	{
		label: "Build",
		links: [link("start"), link("gallery"), link("templates"), link("theme"), link("styles")],
	},
	{
		label: "Learn",
		links: [
			link("docs"),
			{ label: "Coming from React", href: "/docs/getting-started/migrate-react/" },
			{ label: "Upgrading", href: "/docs/getting-started/upgrading/" },
			link("atlas"),
			link("changelog"),
		],
	},
	{
		label: "For AI agents",
		links: [
			link("agents"),
			{ label: "llms.txt", href: "/llms.txt" },
			{ label: "Setup prompt", href: "/prompt.txt" },
			{ label: "JSON API", href: "/api/v1/endpoints.json" },
		],
	},
	{
		label: "Project",
		links: [
			{ label: "GitHub", href: REPO_URL },
			{ label: "npm", href: NPM_URL },
			{ label: "MIT licence", href: `${REPO_URL}/blob/main/LICENSE` },
		],
	},
];
