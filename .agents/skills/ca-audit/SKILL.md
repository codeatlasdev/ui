---
name: ca-audit
description: "Use when the user types /ca-audit or asks to audit, review or critique a screen built with @codeatlasdev/ui: findings only, no edits unless they ask to fix."
---

# Audit a screen

Review mode unless the user says fix: report findings, change no file.

1. Read the [critique playbook](../codeatlas-ui/playbooks/critique.md) of the `codeatlas-ui` skill and say which mode you are in.
2. Target: the files or route the user names; without one, the files changed since the last commit (`git diff --name-only`, plus untracked files).
3. Run `check_svelte` on each `.svelte` file (CLI: `codeatlas-ui check <files>`), then `audit_screen` on the route. Every finding they return is real until shown otherwise; you add the file, the line and the fix from `get_rules`.
4. A finding of your own needs the proof gate: a rule id, a measured value you quote, and one change. Without all three, drop it.
5. Report one line per finding, ranked blocks, slows, looks careless, as the playbook shows. Clean: `✓ pass`, then **Made** (reviewed, no file changed), **Decisions**, **Checked**, **Left open**.

Fix mode (the user asked): fix in that order, check again after each round, at most 3 rounds.
