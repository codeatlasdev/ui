---
"@codeatlasdev/ui": patch
---

The unread count on `NotificationBell` (and any `Badge count` around a control) no longer fails the `optical-center` check on every page (#1841). The count is an indicator on the control's corner, not its label: the anchored badge carries `data-ca-indicator`, which the check skips. Its digits now sit in `.ca-badge__label`, trimmed to the cap height, so they are centred in the pill.
