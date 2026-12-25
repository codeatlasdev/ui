# What to look for in a screenshot

Each entry is a defect people pointed at again and again, with the shape it has in a picture. Sweep the whole image with this list. Report only what you can point at.

## Geometry (check first; most rejections)

| Name | Where and what shape | Test | Usual cause | Change |
|---|---|---|---|---|
| Blank field | Content ends in the top third or the left two thirds; the rest is one flat colour | Draw a box around all content: under about half of the frame on a finished screen | Narrow column on a wide page; one card alone; two rows in a window | Use the width: preview, related records, next step beside it. Or make the one thing large. Never stretch a field |
| Word ladder | One or two words per line in a narrow column | Any line with one word that is not the last | Column too narrow, text in a pill | One line with ellipsis, or give it the width |
| Swollen pill | A badge two or more lines tall, an oval | Scan every pill and button for a second line | Free text inside a badge | Pill for a state only; a name is text |
| Cut edge | Half a letter, half a border, a value ending at the frame | Follow the four edges and every box | Fixed width, hidden overflow | Let it wrap in its place, or scroll with a visible cue |
| Layer on layer | A bubble, floating button, tooltip or tool badge over content | Any two groups of text that intersect | Floating pieces that ignore each other | One corner, one piece; it steps aside |
| Ragged toolbar | Controls of different heights; one alone on a second row | Compare tops and bottoms in the row | Each control with its own size | One size for the row; the search shrinks first, filters fold |
| Orphan | One card alone in the last row of a grid; one button far from its content | Look at the last row and the far right | Fixed columns with an odd count | Change the count, or let the last one span |
| Box in box | Two or more borders around one thing | Count concentric borders | Card inside card, outline on focus plus frame | One frame per group, space for the rest |
| Glued | Text touching a border, two blocks with no gap | Smallest distance between two things | Missing gap | The same step everywhere for the same relation |
| Drifting edge | A title pushed right by its icon while the text below starts further left; an icon floating at mid height beside four lines of text | Draw a vertical line at the start of each text in the card: more than one line | Icon in the same row as only the title; vertical centring against a tall block | One left edge for title and text; the icon above them, or aligned to the first line |
| Uneven row | Cards side by side where buttons sit at different heights | Follow the buttons with a ruler | One long name wrapped | Reserve two lines for the name in every card, or cut it with an ellipsis; pin the button to the bottom |

## Meaning

| Name | Shape | Test | Change |
|---|---|---|---|
| Grey boxes | Rectangles of one tone, label and value rows, one accent button | Blur it: nothing dominates | One dominant thing; a colour per kind; a picture of the subject |
| Twins | Items of the same size, icon and colour; only small text differs | Cover the small text | Give each its face: photo, colour of the thing, initial, state, bar |
| Four equal numbers | A row of cards with the same weight | Which one matters? | One large, the others as its explanation |
| Label dump | A record as a list of labels and values, dashes included | Read only the first line: who, what happened? | Name, one sentence, picture, next step; empty facts left out |
| Legend needed | A dot, a small icon or a colour with no word | Ask what each mark means | Word beside it, or remove it |
| Machine text | "Error:", a path, an id, another language | Look for colons, slashes, codes | A sentence with what happened and what to do |
| Hollow chart | A tall dashed or empty chart; a line of zeros | Fewer than four real points | A sentence with the number, or the empty state |
| Muted alarm | Late things look like the rest | Find the most urgent item in two seconds | Order by urgency; state as colour, shape and word |
| Wall of text | Paragraphs above the content | Count lines before the first real data | One line; the rest behind a help button |

## By surface

- **Work app:** too little per row and per page is as bad as too much. A window with two table rows is not "clean".
- **Phone:** word ladders, two-line buttons, columns off the screen, floating pieces over the main action, sheets that stay open.
- **Dashboard:** the answer first, then what needs the person, then numbers with a comparison, then charts. Dense is welcome when every month, team or measure keeps its own colour and place.
- **Chat:** waiting and failing are the screen. Show who is working and on what.
- **Document, PDF, cover:** it does not reflow. Judge at the size it will be read; no half-blank page, no headline cut.
- **Public page:** the product itself in the first viewport, at a readable size.
- **Game, TV:** hints for the device in the person's hand; nothing from the browser or the tools on top.

## False alarms

- Space around one thing on purpose (a sign-in form, a finished queue) is not a blank field when the eye has one place to go.
- Dense tables for people who live in them are not crowded when columns align and states stand out.
- Repetition across siblings is consistency, not lack of ideas, when the dominant thing changes.
- Do not report radius, line height or half-pixel gaps by eye. Measure them or leave them.
