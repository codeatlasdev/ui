# Moves that answer a NO

Candidates to try and look at, not rules. Pick by the problem you saw. One move changes the composition; do not stack five on one screen: every block above the content pushes the work away.

Component names are from `@codeatlasdev/ui`; confirm props with its MCP server or references. "Own" means a small component you make from its tokens.

## Nothing dominates

| Move | Do | Piece | Good when you see | Goes wrong when |
|---|---|---|---|---|
| One number, then its explanation | One large value, at most three small facts that explain it; a fact that names a record is a link | `Stat`, `InfoTip` | One number is clearly the largest | The screen has no single question |
| The split is the filter | One proportional bar with label, value and count; tap filters, tap again clears | `SegmentedBar` | Slices add up to the headline, the chosen one is obvious | One slice is nearly all: give the others a minimum width |
| Exception out of the number | Junk or unactionable data in one quiet line with a link to fix it | `Text`, link | Quieter than the number | The exception is larger than the total |
| Numbers fold | Secondary numbers closed in one line; remember the choice | `Collapsible` | The first row of work is in the first third | The numbers are the reason for the visit |

## A record that reads like a database

| Move | Do | Piece | Good when you see | Goes wrong when |
|---|---|---|---|---|
| Name it, then tell it | Title is who or what, never an amount or id; one sentence with state and date | `RecordHeader` | Covering the rest, you can still say what happened | The sentence repeats the badge |
| No hollow facts | Leave out missing values; keep a fact only if it changes what the person does | `PropertyList` | No dashes on a new record | A real zero disappears ("nothing left to pay") |
| Missing data is a sentence | "We have no phone for this client. Add one" | `Text`, link | No card whose body says nothing | It blames, or offers no way out |
| A story ending today | Created, each event, then today's state | `Timeline` | The last entry is now | Fewer than three events: use the sentence |

## Work that piles up

| Move | Do | Piece | Good when you see | Goes wrong when |
|---|---|---|---|---|
| A pile becomes a queue | One at a time, how many are left, answer and advance, skip, undo, a finished state | `Dialog`, `Progress` | The button says what happens next | Items must be compared side by side |
| Act on the row | The pending cell is the button; selection for many | `DataTable` `rowActions`, `bulkActions` | The common action needs no menu | Every row shouts a filled button |
| Pick left, work right | Grouped rows; the panel has identity, two facts, contact, items | `MasterDetail`, `ListGroup` | First item chosen, no empty half | Rows wrap to four lines |
| Next step where the object is | Message, call, pay, check again: only those valid in this state | `Button` | One filled button | Five buttons in the header |

## Forms and choices

| Move | Do | Piece | Good when you see | Goes wrong when |
|---|---|---|---|---|
| One question, big | The question in the person's words is the headline; large tiles that show the thing | `StepWizard`, `RadioGroup` cards | The question is the largest text | Experts repeat it all day: add number keys and prefilled links |
| The thing builds beside you | Drawing, running result and answers at the side; tap an answer to edit | `AsideSplit`, own drawing | Every answer changes something visible | Phone: place it after the answers |
| Choose by picture | Tiles that draw each option | `RadioGroup` cards | All options visible | More than about four |
| Draw what was typed | Swatch beside a colour, outline in proportion for a size | Own | Items differ at a glance, name kept | An unknown value gets a default look: show it as unknown |
| Rows that say the current value | Area, its state now, chevron | `SettingGroup`, `SettingItem` | You learn something without entering | The text repeats the label |

## A blank or lifeless place

| Move | Do | Piece | Good when you see | Goes wrong when |
|---|---|---|---|---|
| Live side panel | Beside a short list: what changed this week, who, what is next | `AsideSplit` | It is true today and different tomorrow | It is a tips card |
| Series or sentence | Fewer than four real points: say it; otherwise chart it | Chart or `Text` | No chart of zeros | The sentence hides a real gap in data |
| Zero data, zero furniture | Hide numbers and filters; a drawing of the thing, what it gives, one button | `EmptyState` | One picture, one action | A filter with no results looks like a first visit |
| The journey as a shape | Draw the sequence: route, bench, line, calendar | Own | The order is clear without reading | It is written with arrows |
| The exact subject | Photo or drawing of this item, this place, this colour | `Avatar`, image, own | "Of what, exactly?" has an answer | It repeats or is of something else: remove it |
| A front door with a scene | Drawing from the business that follows the time of day; the form stays first | `AuthLayout` `panel` | Not a logo on a flat slab | It hides the form on a phone, or jokes beside an error |

## A code people learn

- One colour per kind, month or team, repeated on the table column, the card and the chart.
- One icon per measure, always in the same place and order.
- State as colour, shape and word next to the number.
- Movement only for a real event: the item that arrived, moved or was finished. Once, short, off when the person asked for less motion.

## When the page is full

Never answer a new request by adding text to a full page. Give it its own block or page, or take something out. When one block looks weak, borrow the finish of the best sibling.
