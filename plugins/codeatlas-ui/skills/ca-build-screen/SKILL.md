---
name: ca-build-screen
description: "Use when the user types /ca-build-screen or asks to build a screen, page or flow from a brief with @codeatlasdev/ui and have it checked before it is called done."
---

# Build a screen

The brief is whatever came after the command, or the user's last message. Do not start from this file alone.

1. Read the `codeatlas-ui` skill (`SKILL.md`). Decide what the screen is with its [design playbook](../codeatlas-ui/playbooks/design.md), steps 1 to 3, then take the [build-screen playbook](../codeatlas-ui/playbooks/build-screen.md), and follow it in order: brief, kind of screen, recipe, states, check, summary.
2. Ask the `codeatlas-ui` MCP server for every component you have not used in this project (`get_component`, `get_recipe`), or read `node_modules/@codeatlasdev/ui/dist/components.json`. The installed package outranks the skill.
3. Write the screen from library pieces only. No layout CSS, no raw colors, no look-alike of a component.
4. Run `check_svelte` on each file you wrote (CLI: `codeatlas-ui check --changed`), then `audit_screen` on the route. Fix only what a finding names, using the real API in its fix. At most 3 rounds; keep a fix only when it has fewer findings and none new. Then open the pictures and judge them (design playbook, steps 5 to 7).
5. Close with the fixed summary: **Made**, **Decisions**, **Checked**, **Left open** (every finding you kept, with its rule id and the reason).

A screen that does not render is fixed first and never critiqued.
