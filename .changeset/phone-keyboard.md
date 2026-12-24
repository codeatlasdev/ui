---
"@codeatlasdev/ui": minor
---

On an iPhone the keyboard no longer moves the page under a full-screen pane. In `MasterDetail`, `MobilePane`, `AgentChat` and any element with `keyboardAware`:

- the header stays where it is when a field takes focus, by a tap, by the arrows over the keyboard or by a script;
- a drag with nothing to scroll does not pull the page behind the pane;
- the open detail of a `MasterDetail` is as tall as the space the keyboard leaves.

An open `MasterDetail` detail no longer closes and opens again when a state read by a focus handler changes. The pane follows the keyboard in the same frame, and a new line in `MessageComposer` does not move the messages above it.
