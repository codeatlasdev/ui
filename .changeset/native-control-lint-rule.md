---
"@codeatlasdev/ui": minor
---

New `codeatlas-ui lint` and `check` rule `native-control`: a native `<select>` or an `<input>` of type `time`, `date`, `datetime-local`, `month`, `week`, `number`, `range`, `checkbox`, `radio` or `color` in a `.svelte` template is one finding that names the kit component to use (`Select`, `TimeField`, `DateField`, `NumberField`, `SliderField`, `Checkbox`, `RadioGroup`, `ColorField`…). The kit's own sources are not read, and `ca-ui-workaround(#n)` excuses a line.
