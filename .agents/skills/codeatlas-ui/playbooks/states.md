# The state catalogue

A screen is every state it can be in, not the one in the mock. Walk this list item by item **before you build** and write one line per item:

```
- <state>: applies. <what the screen shows, with the piece that draws it>
- <state>: does not apply. <the reason, in one clause>
- <state>: open question. <what you need from the person>
```

"Does not apply" always carries its reason ("offline: does not apply, the screen only runs inside the office network" is an answer; "offline: n/a" is not). An open question stops that state, not the others. Used by [build-screen](./build-screen.md) step 5 and by [critique](./critique.md) to find what is missing.

## Data

| State | What to show | Piece |
|---|---|---|
| Empty, first use | What this is, and the one action that starts it | `Boundary` `empty` snippet, `EmptyState` |
| Numbers and a chart, first use | One `EmptyState` with the next step, not a row of zeros over an empty chart | `EmptyState`, `emptyState` on a chart |
| Empty after a search or filter | That nothing matched, and a way to clear the filter | `EmptyResults` |
| One item | The same layout, not a degenerate list | the list piece |
| Many items (40 and more) | Paging or a virtual list; the toolbar stays reachable | `DataTable` pagination, `VirtualList` |
| Long text (a 45-character name, a 400-character note) | Wraps or truncates with the full text reachable; never pushes a button off the row | `ClampedText`, wrapping cells |
| Missing optional values | `—`, never `undefined`, `null` or an empty gap | the cell, `formatName` and friends with `empty` |
| Large numbers, money, dates | Formatted for the locale, digits that do not jiggle | `formatCurrency`, `formatDate`, `<Text role="num">` |
| Another locale (pt-BR and en) | Decimal comma, date order, plural forms, longer copy | `formatNumber`, `plural`, messages |

## System

| State | What to show | Piece |
|---|---|---|
| First load | The final shape of the content, invisible under about a second, then visible | `Boundary` `shape`, `Skeleton` |
| Reload with data on screen | The data stays; busy, no skeleton | `Boundary` |
| A wait over about 10 seconds | Progress and an estimate | `Progress` |
| Load failed, can retry | What failed, and Retry | `Boundary` `error`, `QueryError` |
| Not allowed, not found, server error | A page that says which, with a way out | `AccessDenied`, `ErrorPage` |
| Offline, reconnecting | That the app is offline and what still works | `ConnectionStatus` |
| The data changed since it was opened | A notice with a refresh, never a silent swap | `UpdateNotice` |

## Activity

| State | What to show | Piece |
|---|---|---|
| Saving | The button busy, the label and size unchanged | `Button loading` |
| Saved | A message that says what happened, then goes away | `toast.success` with one `Toaster` |
| Save failed | The error stays, the input is kept, the next step is named | `Alert`, `FormErrorSummary` |
| Validation | A message under the field, and a summary above a long form | `TextField error`, `FormErrorSummary` |
| Leaving with unsaved changes | Ask before the edits are lost, with Keep editing and Discard | `<UnsavedGuard when={dirty}>` from `@codeatlasdev/ui/kit` (SvelteKit); by hand, `createDirtyGuard` and `DirtyGuardDialog` |
| A destructive action | Ask in words that name the thing; offer undo when it can be undone | `AlertDialog`, `undoable` |
| Work that runs after you leave | Where to see it, and when it is done | `toast`, `Progress` |

## People

| State | What to show | Piece |
|---|---|---|
| No permission for one action | The action present and disabled with the reason, or absent with a note | `Button disabled`, `disabledReason` on a `Screen` action, `RequirePermission` |
| First-time person | What to do first | `OnboardingChecklist`, `EmptyState` |
| Someone else is here or changed it | Who, and what it means for this person | `PresenceList` |
| Read-only | Everything visible, nothing editable, and why | `PropertyList` |

## Interaction

| State | What to show | Piece |
|---|---|---|
| Hover, focus, pressed, disabled | A visible focus ring on every tab stop; disabled says why | the component's own states |
| Keyboard only | A logical tab order; Escape closes what opened | native controls, `Dialog` |
| Touch, 320 to 390 px | No horizontal scroll, targets 44 px (global under `(pointer: coarse)`), the primary in the bottom bar | `Screen`, `StickyActions` |
| Wide, 1280 px and up | Panes by width, not a stretched column | `PageShell` `layout` |
| Light and dark | Both read; no color that exists in one only | `--ca-*` tokens |
| Reduced motion, text at 200% | Opacity only; nothing clipped | motion tokens |

## Add a state

A state the catalogue lacks goes in this file as a row (state, what to show, piece) and is answered like the others. A piece the library lacks is a workaround with a marker ([library-gaps.md](../references/library-gaps.md)).
