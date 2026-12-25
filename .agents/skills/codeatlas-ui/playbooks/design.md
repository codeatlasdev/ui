# Design the screen, then judge the picture

You are the designer here, not a form filler. The person gave you one prompt and expects a product they are proud to open. Decide, build, look at it, and make it better before you show it. Checks that pass are the floor, never the goal: this playbook decides what the screen is and judges the picture; [build-screen](./build-screen.md) decides pieces, props and checks.

## What "life" is

A screen is alive when **the subject of the work is visible in it and it answers the person**. Five signs, all of them things you can point at:

1. **Subject.** Something on the screen could only belong to this product: the loaf in the oven, the label with its real colour, the route, the patient's timeline. Swap the product name: if the screen still makes sense, there is no subject.
2. **Meaning at a glance.** Colour, icon, size and position say something before any word is read. One colour per kind of thing and one icon per measure, the same everywhere. Late, waiting and done look different from three metres away.
3. **Now.** It shows what is happening today and what changed: who, when, how much is left. Not a registry of rows.
4. **An answer and a next step.** It says what the numbers mean and offers the one thing to do.
5. **Finish.** Nothing cut, wrapped, overlapped, misaligned or left empty. A living screen with one broken pill reads as abandoned.

Life is **not**: a gradient, blobs, glow, an emoji, a mascot in the corner, confetti, an icon in front of every label, more text, more cards, or motion that loops. Colour and a character do not save a wrong or broken state. Decoration that carries no information is noise.

Two things that sound opposite and are not:

| Wanted | Also wanted | How both hold |
|---|---|---|
| Minimal | Alive | Few controls and quiet frames; colour, picture and movement in the content |
| Little text | Rich information | Show it: picture, bar, state, number. Words on demand |
| No dead space | Not crowded | Fill with the next useful thing. Dense is fine when a stable code of colour and position organises it |
| Bold | Familiar | Be bold in the content. Keep navigation, search, order of steps and names where people expect them |

## Work in this order

### 1. The scene (before any component)
Write six lines, with real data:

```
Who, where, holding what:      a baker at 5 am, tablet on the wall, flour on the hands
The question in their head:    "what goes in the oven next?"
What they do next:             start the rye, tell the counter it will be late
The objects of this world:     loaf, crust colour, tray, oven door, timer, flour sack
The normal case, the messy one, the empty one
What they can say after 5 seconds of looking
```

### 2. Choose a direction, on paper
Write **five** one-line directions for the main screen. Each names the **dominant thing** (what is seen first and why this person needs it first), its **form** (what is drawn: a shelf, a timeline, a map, one huge number, a queue, a face; "a card" is not a form), and one **signature detail** from the objects above. Beside each write how likely you would draw the same for another product, 0 to 100.
Drop the ones that survive a product swap. Keep the least typical one that still makes the job faster, and say why in one line. Four equal number cards over a table is the typical one: choose it only with a reason.

For a new product, or when two directions tie, build the first viewport of two and compare the pictures.

### 3. Freeze the promise
In a new app, choose the identity before the first component: accent, display and body face, corner, how warm or cold the neutrals are, light or dark by where it is used. One line of reason each, from the brief. A kit left as it came is the fastest way to look like everyone else, and the easiest thing to forget.
```
Dominant thing:
Signature detail:
Colour code:      kind → colour (whole app, one file); state → colour + word
Type:             the one big thing, titles, body. No near-equal sizes
Picture:          what is drawn and what it tells
Movement:         which real event moves, once
Five promises someone can check in a screenshot, yes or no
```
**Locked** once per product: tokens, control heights, icon set, type scale, where search and the main action live, words for actions. **Free** on every screen: the dominant thing, its form, the composition of the content area, the signature detail. Use the freedom. If the library has no piece for the drawing, make a small component of your own from its tokens; do not fall back to a table because it was easier.

### 4. Build, with the states that nobody designs
Loading in the shape of the result, empty with the first action, no results with "clear", late and failed with what to do, one item, forty items. Put a 45-letter name inside every repeated card: one card that wraps makes the whole row uneven. Then the phone: not the desktop squeezed, but what that person does on it.

### 5. Look at it. Really look
Take screenshots at 1440 and 390 px, light and dark, plus the empty state, and open them. For each, in this order:

1. **Blind read.** Before remembering what you meant: what is this for, what do I see first, second, third, what would I click?
2. **Geometry sweep**, left to right, top to bottom, with the list in [signatures](../references/signatures.md): blank fields, broken text, overlaps, orphans, uneven rows, boxes in boxes.
3. **Blur test.** Squint or shrink it to a thumbnail. Is one thing clearly dominant? If only rectangles of one tone remain, there is no life yet.
4. **Swap test.** Imagine another company's name on it. What would look wrong? If nothing, go back to step 2.
5. **Twin test.** Cover the small text. Can you still tell the items apart?
6. **Family test.** Put it beside its sibling screens. Same frame, different protagonist.

### 6. Judge, with yes or no
Answer each with YES, NO or CANNOT TELL and the place in the picture that proves it. A clean screen is a valid answer: never invent a fault to have something to say. No total score. A geometry NO (cut, overlapped, uneven) is a lead: confirm it with `audit_screen` or a measurement before you change code.

| Group | Statement |
|---|---|
| Subject | A stranger names the job of this screen in one sentence |
| | Something visible belongs only to this product's world |
| Hierarchy | The first thing seen is the dominant thing |
| | Nothing else has the same weight |
| Finish | Nothing is cut, wrapped, overlapped or orphaned, at both widths |
| | No large area is blank without a job |
| | Controls in one row share height, text size and baseline |
| Next step | The main action is visible and says what happens |
| | Empty, late and failed say what to do |
| Character | One memorable choice comes from the subject |
| | Colour and picture carry information, with one stable code |

Any NO in Subject, Hierarchy or Finish means it is not done. Fix the costliest three, look again.

### 7. Improve with courage, then stop
- One round may change the **composition**, not only details. When the dominant thing does not work twice, do not polish: take another direction from step 2.
- Pick a move from [moves](../references/moves.md) that answers the NO. Do not add a section to fill a hole; change what is there.
- Keep every version. Compare the new one with the **best** so far, side by side, and ship the best, not the last.
- Stop when every gate is YES and a new version no longer wins. Three rounds is normal.
- If you can, let a fresh agent do steps 5 and 6 with only the pictures and the promise, not your explanation.

## Tell the person
Show the pictures. Say in three lines what the screen answers, the choice that makes it theirs, and what you doubt. Do not list the checks as if they were the achievement.

## Limits

The signs and tests come from one product owner's reactions to screenshots of several products. They describe that judgement, not a law about people. When the person in front of you likes something else, that wins. A model is a weak inspector of small defects from a picture: use the detectors for those, and your eye for what is dominant, what is missing and what could belong to any product.
