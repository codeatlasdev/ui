/**
 * `@codeatlasdev/ui/testing/audit`: the release audit (#1071): the verdict, the calibrated detectors, the
 * slow-API mode and the reload-stability check (#974). Imports no Node builtin, so a browser bundle can
 * import it. `defineAudit`, which reads and writes result files, is `@codeatlasdev/ui/testing/audit/node`.
 */
export * from "./audit-detectors.js";
export * from "./audit-focus.js";
export * from "./release-audit.js";
export * from "./reload-stability.js";
