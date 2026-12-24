import { REPO_URL } from "../src/cli/agent-guide.ts";

/** One section of llms.txt that lists open requests, or nothing when there is none. */
export const requested = (heading: string, requests: { number: number; title: string }[] = []) =>
	requests.length
		? [
				{
					heading,
					links: requests.map((r) => ({ title: r.title, href: `${REPO_URL}/issues/${r.number}` })),
				},
			]
		: [];
