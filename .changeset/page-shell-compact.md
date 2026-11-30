---
"@codeatlasdev/ui": minor
---

`PageShell density="compact"` (#1044): a one-line header of at most 48px (16px inline icon, smaller title, count as text, description as the title's tooltip and accessible description), with dev warnings for more than one filled action and a description over 80 characters. `filters` puts filter controls in a popover behind a Filters button on the header line, `activeFilters` shows removable chips only while a filter is set, and `view` holds the view switch at the end of the line. `auditLayout({ headerBudget })` fails a header block over 15% of the screen (25% on a phone).
