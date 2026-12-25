// Sending from the screen: slash commands first, then the composer glides to its place.
import type { AgentChatController } from "../types.js";
import { glide } from "./screen.svelte.js";
import { type ChatCommand, expanding } from "./text.js";

export function sender(
	chat: () => AgentChatController,
	commands: () => readonly ChatCommand[],
	root: () => HTMLElement | undefined,
	sent: () => void,
	empty: () => boolean
) {
	return (text: string, files: File[] = []) => {
		const id = chat().threadId;
		return expanding(commands(), text, (value) => {
			const composer = empty()
				? root()?.querySelector<HTMLElement>(".ca-agent-chat__bottom")
				: null;
			// Not when the command took its time and this is another conversation, or another person's.
			if (chat().threadId !== id || !chat().send({ text: value, files })) return false;
			sent();
			void glide(composer);
			return true;
		});
	};
}
