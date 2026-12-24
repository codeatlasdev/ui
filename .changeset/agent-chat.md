---
"@codeatlasdev/ui": minor
---

`@codeatlasdev/ui/chat`: a complete chat on the AG-UI protocol. `createAgentChat` (headless runtime: stop, retry, queue, approvals, undo, history), `AgentChat`, `AgentWindow`, `AskAgent`, `ChatTurnView`, `ChatTrace`, `defineChatTool`, `localChatHistory`, and `mockAgent` from `@codeatlasdev/ui/chat/testing`. No `@ag-ui/*` package is required.

The chat also paces streamed text, numbers citations and lists sources, finds in the conversation, waits out being offline or a busy thread, resumes a running answer (`resumeUrl`), previews what an approval would change, takes dropped files, loads parts such as find, approval inputs and the thread list on first use, binds a field to the shared state (`stateField`), and can be opened or asked from anywhere (`openAgent`, `askContext`).
