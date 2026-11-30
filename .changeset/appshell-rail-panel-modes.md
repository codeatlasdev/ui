---
"@codeatlasdev/ui": major
---

AppShellLayout rail and panel, all additive. Rail: `railOverflow={RailMore}` (opt-in, the exported `RailMore`) moves the modules that do not fit the height into a trailing "More" menu (label, badge, shortcut); the default scrolls the dock with an edge fade, chevron buttons and the active module kept in view. The dock is one tab stop with ArrowUp, ArrowDown, Home and End (roving tabindex), and `NavModule.group` draws a hairline between groups in the rail and in the "More" lists, with `NavModule.shortcut` for the menu. Panel: `panelHeader` and `panelFooter` snippets (the footer pins to the end of the panel) and a bindable `panelOverride` that swaps the whole panel for your content, such as an account panel opened from `railBottom`, without a route change (#820, #1169). `navigateOnSelect={false}` selects a module in the rail without navigating and `panelForSingleItem` opens the panel for a one-destination module (#1170). `autoCollapseBelow={1280}` starts a narrow session with the panel closed without writing the storage, so the stored preference survives (#1171). The rail dock is now one tab stop: Tab enters and leaves it once and the arrow keys, Home and End move between modules, where each module was a Tab stop before.

Migration: v5-rail-one-tab-stop
