---
"@codeatlasdev/ui": patch
---

`auditLayout` no longer reports a Kanban card link and its "Move to" button as overlapping (#2130). A link or button that holds elements (a card, a row) and paints no fill, border or shadow is now measured by its content box: the padding it reserves for a control laid over it is empty, not content. A filled or bordered control and a link that is plain text keep their whole box, and text that really runs under a control is still reported.
