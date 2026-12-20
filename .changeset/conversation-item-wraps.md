---
"@codeatlasdev/ui": patch
---

`ConversationItem`: at 200% text the row stays inside its column, and the title and preview wrap to two lines once the text column is narrower than 13rem (#1845). Before, the row grew past the list and pushed the time and the unread badge out of view. At 100% a list keeps its one-line rows.
