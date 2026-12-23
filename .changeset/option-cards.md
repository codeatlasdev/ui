---
"@codeatlasdev/ui": minor
---

`CheckboxGroup`: several choices with the items of `RadioGroup`, as rows or selectable cards. Items of both take `meta` (a price) and `disabledReason`. Accessibility change in `RadioGroup variant="cards"`: a card is now named by its title alone (it was title and description), and price, description and reason are read as its description. A test that matched the full name needs the title.
