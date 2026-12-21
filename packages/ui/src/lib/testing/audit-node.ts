/**
 * `@codeatlasdev/ui/testing/audit/node`: `defineAudit` (#1071), the harness that generates the Playwright
 * config, the spec, the shards and the report. Node only: it reads and writes result files. The verdict and
 * the detectors it uses are in `@codeatlasdev/ui/testing/audit`.
 */
export * from "./audit-shard.js";
export * from "./define-audit.js";
