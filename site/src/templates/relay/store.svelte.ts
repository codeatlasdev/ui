import { toast } from "@codeatlasdev/ui";
import { conversations } from "./conversations";
import type { Agent, Conversation, Message, Queue } from "./types";

export const agents: Record<Agent, string> = {
	noor: "Noor Haddad",
	theo: "Theo Brandt",
	ines: "Ines Moreau",
};
export const me: Agent = "noor";
/** The team answers within four hours. */
export const PROMISE = 240;
export const firstName = (name: string) => name.split(" ")[0] ?? name;

export const span = (min: number) =>
	min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;

export function createInbox() {
	const list = $state(conversations());
	const drafts = $state<Record<string, string>>({});
	let tick = 0;

	const add = (c: Conversation, kind: Message["kind"], text: string) =>
		c.messages.push({ id: `${c.id}-new${++tick}`, kind, by: agents[me], time: "14:20", text });

	return {
		list,
		drafts,
		in: (queue: Queue) => list.filter((c) => c.queue === queue).sort((a, b) => b.waited - a.waited),
		reply(c: Conversation, text: string) {
			add(c, "out", text);
			c.assignee ??= me;
			c.time = "14:20";
			c.waited = 0;
			c.queue = "them";
			add(c, "event", `Now waiting on ${firstName(c.customer)}`);
		},
		note(c: Conversation, text: string) {
			add(c, "note", text);
		},
		assign(c: Conversation, agent: Agent) {
			if (c.assignee === agent) return;
			c.assignee = agent;
			add(c, "event", `Assigned to ${agent === me ? "you" : agents[agent]}`);
		},
		close(c: Conversation) {
			const { queue, waited } = c;
			c.queue = "closed";
			add(c, "event", "You closed the conversation");
			toast.show(`Closed: ${c.subject}`, {
				duration: 8000,
				action: {
					label: "Undo",
					onClick: () => {
						c.queue = queue;
						c.waited = waited;
						c.messages.pop();
					},
				},
			});
		},
		reopen(c: Conversation) {
			c.queue = "us";
			add(c, "event", "You reopened the conversation");
		},
	};
}

export type Inbox = ReturnType<typeof createInbox>;
