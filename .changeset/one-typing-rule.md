---
"@codeatlasdev/ui": patch
---

Character shortcuts use one rule for "the user is typing in a field" (#1988): the `/` of `AppList` and `DocsHeader`, the `DisplayOptions` shortcuts, the `Whiteboard` tool keys and `ContextMenu`, which leaves a text field the browser's own menu. A text input, a textarea, a select or editable content still keeps the key. With focus on a checkbox, a radio or a button the shortcut now works: before, each component had its own copy of the rule, and some of them treated any `<input>` as typing. The canvas keeps its arrows and Space away from any control inside a node, because a radio and a slider use the arrows and a checkbox uses Space.
