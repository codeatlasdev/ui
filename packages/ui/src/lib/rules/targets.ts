import type { RuleTopic } from "./types.js";

export const targets: RuleTopic = {
	id: "targets-focus",
	title: "Targets and focus",
	summary:
		"How big and how far apart a control is, and where keyboard focus goes. Fail under 24 px (the standard's floor); warn under 44 px on a coarse pointer (the platform guides' size).",
	rules: [
		{
			id: "target-size-min",
			title: "A pointer target is at least 24 by 24 CSS px",
			check:
				"Every pointer target measures at least 24 by 24 CSS px, or a 24 px circle centred on it meets no other target or circle.",
			why: "A target under 24 px is missed by people with a tremor, large fingers or a moving hand, and a miss presses the neighbour.",
			fix: "Use `Button` or `IconButton` at their own size and never shrink one with app CSS; in a dense row keep `--ca-space-2` or more between controls.",
			strength: "standard",
			sources: ["W06", "E07"],
			severity: "error",
			checkable: "dom",
			scope:
				"Pointer inputs; inline links, user-agent controls, an equivalent control and essential sizes are exempt.",
		},
		{
			id: "target-size-coarse",
			title: "A target is at least 44 px on a coarse pointer",
			check:
				"Under `(pointer: coarse)` every control has a hit region of at least 44 by 44 CSS px.",
			why: "A fingertip is wider than a cursor: 44 pt (Apple) and 48 dp (Material) are the sizes the platform guides ask for, above the 24 px floor.",
			fix: "Leave the global 44 px target of `(pointer: coarse)` alone, grow the hit area with padding rather than the glyph, and never write an override in the app.",
			strength: "guideline",
			sources: ["H04", "G13"],
			severity: "warn",
			checkable: "dom",
			scope: "`(pointer: coarse)`.",
		},
		{
			id: "target-spacing",
			title: "Targets are separated by at least 8 px",
			check: "The gap between two adjacent targets is at least 8 CSS px.",
			why: "Space between targets keeps a tap from landing on the wrong one and keeps the information density balanced.",
			fix: "Put `gap: var(--ca-space-2)` or more between adjacent controls, or use `ButtonGroup` and `Stack` which already space them.",
			strength: "guideline",
			sources: ["G13", "H07"],
			severity: "warn",
			checkable: "dom",
		},
		{
			id: "focus-indicator",
			title: "A tab stop on screen has an outline or a ring",
			check:
				"Each on-screen stop of the Tab order has an outline or a box-shadow ring while focused.",
			why: "A person using the keyboard cannot tell where they are on a stop that shows nothing.",
			fix: "Keep the core's focus system (`--ca-focus-ring`, `--ca-focus-offset`) and never write `outline: none` on a control; a custom control uses `:focus-visible` with the ring token.",
			strength: "standard",
			sources: ["W16"],
			severity: "error",
			checkable: "dom",
			detector: "focus-indicator",
		},
		{
			id: "focus-offscreen",
			title: "Tab never lands outside the viewport",
			check:
				"No stop of the Tab order lies outside the viewport (a skip link parked off screen until focus is exempt).",
			why: "Focus on something you cannot see leaves the person with no place to read or act, and the page does not scroll to it.",
			fix: "Remove `tabindex` or `visibility` tricks on hidden content: use `inert` or `hidden` on what is off screen, and `Drawer` or `Sheet` for panels that slide in.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "focus-offscreen",
		},
		{
			id: "focus-after-tap",
			title: "Activating a control keeps focus in place",
			check:
				"After a control is activated, focus stays on it, moves into what it opened, or the control is gone; it never falls to the page body.",
			why: "Keyboard and screen reader users lose their place when focus drops to the top of the page after they press something.",
			fix: "Do not re-render the control's parent on activation: keep the node, or move focus on purpose; `Dialog`, `Popover` and `Sheet` already move focus in and give it back.",
			strength: "heuristic",
			sources: [],
			severity: "error",
			checkable: "dom",
			detector: "focus-after-tap",
		},
		{
			id: "focus-not-obscured",
			title: "A focused control is never fully covered",
			check:
				"A control that receives keyboard focus is not entirely hidden by a sticky header, a fixed bar or a banner.",
			why: "Focus that moves under a fixed bar is invisible, so a keyboard user cannot see what they are on.",
			fix: "Register fixed bars with the shell (`AppShellLayout` insets, `StickyActions`) so the page scrolls focus clear of them, and add `scroll-padding` from `--ca-shell-inset-top` and `--ca-shell-inset-bottom`.",
			strength: "standard",
			sources: ["W05", "E07"],
			severity: "error",
			checkable: "dom",
		},
		{
			id: "focus-indicator-appearance",
			title: "The focus indicator is at least 2 px and 3:1",
			check:
				"The focus indicator covers at least a 2 CSS px perimeter of the control and changes by at least 3:1 between focused and unfocused.",
			why: "A thin or faint ring is invisible to people with low vision, and the highest conformance level asks for this size.",
			fix: "Draw focus with `--ca-focus-ring` and `--ca-focus-offset` only; do not thin it or recolor it in the app.",
			strength: "standard",
			sources: ["W14"],
			severity: "warn",
			checkable: "dom",
			scope: "The strictest conformance level (AAA).",
		},
	],
};
