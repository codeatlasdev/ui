// `@codeatlasdev/ui/chat`: a chat on the AG-UI protocol. The runtime is headless and safe on the server; the
// views only read it and call it. The building blocks of the root entry are re-exported here.
export { default as ApprovalCard } from "../components/Chat/ApprovalCard.svelte";
export { default as ChatError } from "../components/Chat/ChatError.svelte";
export { default as ChatThreadList } from "../components/Chat/ChatThreadList.svelte";
export type { PromptSuggestion } from "../components/Chat/chat.js";
export { default as MessageComposer } from "../components/Chat/MessageComposer.svelte";
export { default as AgentChat } from "./AgentChat.svelte";
export { default as AgentWindow } from "./AgentWindow.svelte";
export { default as AskAgent } from "./AskAgent.svelte";
export { default as ChatTrace } from "./ChatTrace.svelte";
export { default as ChatTurnView } from "./ChatTurn.svelte";
export { type AgentRequest, askContext, openAgent } from "./ask.js";
export { createAgentChat } from "./chat.svelte.js";
export { type LocalChatHistory, localChatHistory } from "./history.js";
export { failureFrom } from "./reducer.js";
export { defineChatTool, toolTitle, type ViewPropsOf } from "./tools.js";
export { toTurns } from "./turns.js";
export type * from "./types.js";
