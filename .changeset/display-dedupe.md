---
"@codeatlasdev/ui": patch
---

Display components repeat less internally: Highlight and StrikeThrough share their element props, the settings skeletons share their rows, the charts share their status and axis formatting, the audio and video players share their seek logic, and the command palette, docs header, data table controls, banner close buttons, message retry buttons and page titles each have one source for what they repeated. Behaviour, props and the rendered output are unchanged.
