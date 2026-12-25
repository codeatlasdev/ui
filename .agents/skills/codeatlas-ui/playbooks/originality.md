# Make it not look generated

A screen can pass every check and still look like every other generated page: a centered headline, three equal cards, a glow behind it, numbers nobody can check. This playbook removes those tells. Run it on a marketing, landing, docs or showcase page, and on any screen someone called "generic". It is not a rebrand: the theme (`ThemeOptions`: preset, style, radius, fonts) is the brand, and a match below is a reason to look, never permission to replace a token.

## 1. Name the surface first

One line before any edit: what the visitor is there to do on **this** page.

| Surface | The visitor is here to | First viewport | Library |
|---|---|---|---|
| persuade | understand an offer and act | the promise, the one action in working form (a real button, a real field), the product itself | `Section`, `Container`, a live demo or template |
| operate | get a task done, again and again | the task; no hero | `AppList`, `AppForm`, `AppSettings`, `PageShell` |
| read | learn or look something up | the title and the text; no hero | `DocsShell`, `.ca-prose`, `TableOfContents` |
| showcase | experience the work | the work, large | the gallery stage, `Screen` |

Operate and read surfaces keep the kit's components. That is the start, not the finish: an operate screen still needs one thing that makes it this product's ([design](./design.md)). A read surface needs only the copy and honesty rules, which hold everywhere. An **operate** surface looks generated in its own way:

| Tell | Instead |
|---|---|
| Every icon, label and box is the same gray, and the only colour is the primary button | A colour per kind (`catTones`), the same in the navigation, on the page and in the rows |
| The row starts with `#1042` | It starts with who or what: `UserCell`, `Avatar`, `IconTile`, `Image`; the number comes after |
| "Manage your orders" under the title | What waits: "8 orders, 2 to ship today" |
| Four numbers, a chart and nothing to do | The two or three things that need this person, each a link |
| A form that is a stack of fields | The result beside it, changing as they type |
| "No data" in the middle of a blank page | An `EmptyState` with its `scene` and the first action |

The three questions of [build-screen](./build-screen.md) step 4 answer it. The rest of this page is for persuade and showcase.

## 2. Look for the tells

Each row is evidence to check on the page in front of you, not a verdict. When one is there, say what it breaks for this visitor (hierarchy, reading, the task, honesty), then make the one change.

| Tell | Why it reads as generated | Instead |
|---|---|---|
| Centered headline, two equal buttons, then three equal icon cards | The default composition; nothing about the product decides it | Let the content decide: promise on one side and the product on the other, one lead item larger than the rest, or a single statement with its proof under it |
| Every section has the same label, title, gray subtitle and grid | One rhythm for every job | Vary width and density by job: proof dense, story narrow, pricing tabular |
| A tiny uppercase label over every heading | Decoration standing in for a heading that says something | Delete it, or move its words into the heading |
| A row of big round numbers ("99%", "10x", "150+") | Unsourced, so unbelievable | One real number with its unit, date and source, in a sentence |
| Testimonials, logos or counts nobody can check | Invented proof | Real and linked, or leave the slot as `TODO(content)` and ask |
| A mock dashboard drawn from styled boxes | Placeholder that pretends to be product | A real page of the library, live (`PageThumb`, a template route) or a real screenshot |
| Glow, blur blobs, gradient text, a purple-to-indigo wash | Atmosphere with no job | Flat fills from the theme; the brand color on the one primary action and the current state |
| Glass on cards, nav and badges at once | Blur as a default skin | `defaultStyle` decides the material; `glass` and `frosted` stay opt-in, on surfaces that float over content |
| An icon in every card, bullet and heading | Icons as filler | Icons where they speed recognition: nav, controls, status |
| "Get started" or "Learn more" under every card | One label repeated until it weighs the block | Verb and object ("Copy prompt", "Browse the gallery"); one section-level action instead of one per card |
| "Unlock", "seamless", "supercharge", "Not just X. A Y." | Copy that could sell anything | What it does, for whom, with a concrete noun or number |
| A blinking caret, a pulsing dot, a ticker that never stops | Motion that asks for attention forever | Animate a real change once; static status stays static |
| One radius and one big shadow on everything | No role behind the shape | The theme's radius scale by role (controls small, containers medium); elevation only on what floats |
| A whole page shrunk into a frame beside the headline | Nothing in it is readable; it is a thumbnail pretending to be a product, and a frame that bleeds off the screen reads as broken | Components at their real size, few enough to read (two numbers, one chart, one action), in the page's own look; a page thumbnail belongs in a gallery grid, not the hero |
| A demo that cycles colors, styles and dark mode by itself | Motion with no cause, and a first screen in a look the page does not have | Start as the page is (preset, `defaultStyle`, scheme inherited); restyle only when the person touches the dock |
| Sections that fade or rise in as you scroll | The content is missing for a screenshot, an audit, find-in-page and a fast reader | Paint the final state; animate one real gesture (the headline), once |

## 3. One frame, one edge

Measure it, do not eyeball it. On a wide screen (1440 to 1600 px) and at 390 px, read the left edge (`getBoundingClientRect().left`) of the header's brand, the `h1`, every section heading and the first block of each section: they are one number. A page that is not the header's width (a hero whose content box is 76rem under a 1440 px header) puts the headline 200 px right of the logo, and the eye reads every section after it as misaligned. Give every band the header's content box: the same max width and the same inline padding (on this site `--lp-max` and `--lp-gutter`). Nothing bleeds off the right edge unless the whole page is built to bleed. On a phone, every control keeps 12 px from the screen edge (`gutter`).

## 4. The first viewport has one job

At 1280 px and at 390 px: the visitor reads what the product does and sees the one action without scrolling. A persuade hero is one screen tall at most, its headline at most three lines at 1440 px and its action above the fold on a phone. The visual beside it is the product, running and readable at its real size: a few real components in the page's own look, the one thing a visitor can try in five seconds. In a two-column hero the copy and the product are centered on each other (their vertical centers within a few px), and both stay inside the frame of §3.

## 5. Type, space and color come from the theme

- Display and body faces are the theme's (`fonts.display`, `fonts.body`); a headline is at least 2.5 times the body size on desktop, `text-wrap: balance`; body copy `text-wrap: pretty`, 45 to 75 characters a line.
- Space is the scale (`--ca-space-N`): close for related things, far between groups, farther between sections.
- One accent with one job: the brand color marks the primary action and the current state.

## 6. Check

The detectors judge what they can measure: run `audit_screen` at 390 and 1280 px, light and dark (in a running dev app, the overlay pill reads the same detectors live). `optical-center`, `control-wrap`, `glued-panel`, `tight-stack`, `status-as-action`, `empty-band`, `gutter` and `proportional-digits` catch the craft half of this list; the frame of §3 is one `getBoundingClientRect().left` per heading; the rest (composition, copy, honesty) goes through the proof gate of [critique](./critique.md): the rule, the measured value, one change. Look at a screenshot of every section before saying done: a check that passes on a page you never looked at proves nothing about how it looks. Close with **Made / Decisions / Checked / Left open**; every `TODO(content)` you left goes under **Left open**.
