---
"@codeatlasdev/ui": minor
---

Canvas ports (#1835): `PortDef.tone` (and `PortSpec.tone` in `canvas/flow`) accepts `success`, `warning` or `error` and colours the handle and its label, so an approved and a rejected branch read at a glance. `Canvas portLabels={false}` draws the handles without their labels, for nodes that draw their own outputs.

Fix: when `ports(node)` built new objects on every call (as `FlowEditor`'s `portsOf` does), every handle was drawn at the top corner of its side, and the labels of a block's outputs piled on top of each other. Handles are now spread evenly along each side again; edges were already anchored correctly.
