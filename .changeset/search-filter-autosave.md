---
"@codeatlasdev/ui": minor
---

Search, filters and autosave. `SearchField` (#1212): debounced `onsearch`, a clear button, Esc to clear, a `role="search"` landmark and a spoken result count. `FilterBar`, `ActiveFilterChips` and `EmptyResults` (#1192): filters that apply at once or from a sheet with "Show N results", removable chips of the filters in force, Clear all and an empty result with a way out. `onsave` on `TextField`, `Select` and `Switch` (#1211): saves on blur or Enter, shows Saving, Saved or an error with Try again, keeps the text when refused, and Esc restores the last saved value.
