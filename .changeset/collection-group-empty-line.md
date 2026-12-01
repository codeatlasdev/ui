---
"@codeatlasdev/ui": minor
---
`CollectionGroup` merges the empty collections of a grid into one line (#992). A collection with items is drawn by your `card` snippet in the parent's grid; every empty one becomes a single `EmptyState size="row"` that spans the row ("Nothing pending in: A, B, and C", the list built by `Intl.ListFormat`, text in `en` and `pt-BR`), a labelled group whose names are links (`href`), buttons (`onselect`) or text. One full collection and four empty ones are one card and one line; all empty is only the line; none empty has no line. The docs state the rule: repeated empties are grouped, an empty never takes a whole card in a grid of siblings.
