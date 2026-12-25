// What the screen reads out of turns, and slash commands.
import { textOf } from "../reducer.js";
import { citeSources } from "../sources.js";
import type { ChatTurn } from "../types.js";

export interface ChatCommand {
	name: string;
	description: string;
	expand: (rest: string) => string | Promise<string>;
}

/** The rows find-in-conversation searches. */
export const searchRows = (turns: readonly ChatTurn[]) =>
	turns.map((turn) => {
		const answer = turn.parts.flatMap((p) => (p.kind === "text" ? [p.text] : [])).join("\n");
		return {
			key: turn.id,
			text: `${textOf(turn.question)}\n${citeSources(answer, turn.sources, { link: false })}`,
		};
	});

/** An answer is on its way. */
export const busy = (status: string) => /^s/.test(status); // "submitted", "streaming"

/** `/name rest` sends what the command makes of it; anything else goes as it is. */
export function expanding(
	commands: readonly ChatCommand[],
	text: string,
	send: (text: string) => boolean
): boolean | Promise<boolean> {
	const match = /^\/(\S+)\s*([\s\S]*)$/.exec(text);
	const command = match && commands.find((c) => c.name === match[1]);
	if (!command) return send(text);
	return Promise.resolve(command.expand(match[2] ?? "")).then(send);
}
