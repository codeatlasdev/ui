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
	return (text: string, files: File[] = []) =>
		expanding(commands(), text, (value) => {
			const composer = empty()
				? root()?.querySelector<HTMLElement>(".ca-agent-chat__bottom")
				: null;
			const taken = chat().send({ text: value, files });
			if (!taken) return false;
			sent();
			void glide(composer);
			return true;
		});
}
