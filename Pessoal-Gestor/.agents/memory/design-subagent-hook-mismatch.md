---
name: Design subagent hook-name mismatches
description: A design subagent can call an API hook by a plausible but wrong name (e.g. guessed from the domain action instead of the generated operationId); Vite reports it as a missing-export error only at runtime, not at TS-author time.
---

When a design subagent wires up generated API hooks (`@workspace/api-client-react`), it sometimes invents a hook name that reads naturally (e.g. `useVacationGozo` for "concede vacation") instead of the actual generated name (`useGozarVacation`, derived from the OpenAPI `operationId`). This surfaces as a Vite "does not provide an export named ..." runtime error in the browser, not a build-time TS error, so it's easy to miss if you only run `tsc`.

**Why:** The generated client names hooks after `operationId`, not the domain verb the brief used. The subagent's brief describes behavior ("register the gozo of a period"), so it can plausibly guess a different name than what codegen actually produced.

**How to apply:** After any design-subagent frontend delegation that wires up generated hooks, grep the new/changed page files for their hook imports and cross-check each import name against `grep "^export " lib/api-client-react/src/generated/*.ts`. Also always screenshot the new pages (not just typecheck) — the missing-export failure only shows up as a runtime overlay, not a `tsc` error.
