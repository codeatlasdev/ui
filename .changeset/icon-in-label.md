---
"@codeatlasdev/ui": minor
---

An icon written inside the label of a `Button`, `TabsTrigger`, `Badge`, submenu trigger or navigation link now sits where the `leading` slot puts it, with the same gap, wrapped or not (#3077).

Behaviour change: an icon among a control's children is an error in `codeatlas-ui check` (`--fix` moves it to its snippet), and `codeatlas-ui audit` fails on any icon more than 0.5 px off the line of text beside it.

Migration: v5-icon-child-error
