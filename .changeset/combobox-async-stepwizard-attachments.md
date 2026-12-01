---
"@codeatlasdev/ui": minor
---

Combobox gets `loadOptions` (debounced, aborted when replaced, loading, empty and error states, `minChars`, "Showing N of M" with paging by scroll or arrow), `virtualize` for thousands of options and `sheet="coarse"` for a bottom sheet on a touch screen (#720). `@codeatlasdev/ui/forms` gets `StepWizard`, `ChoiceList`, `StepSearch`, `StepList`, `createStepForm`, `prefillStepForm` and `clearDrafts`, with the pure rules `choiceKeyAction`, `searchEnterAction`, `filterOptions`, `isEmptyAnswer`, `parseDecimalBR`, `maskTime` and `isValidTime` (#1119). `FileUpload` gets `limits` (count and size by type, in-flight files counted), `onreject`, `inFlight`, paste, a drop that obeys `accept`, a `tray` with preview, status, progress and refusals, `altRequired` with a bindable `ready`, and the `dropfiles` action in `@codeatlasdev/ui/actions` (#1159).
