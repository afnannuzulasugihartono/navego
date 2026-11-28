# Fleet model preference and fallback (2026-11-28 16:00 WIB)

## Owner instruction

Use `opencode/hy4-flash-free` (personal / OpenCode) for the whole fleet; fall back to the three NVIDIA minimax keys when a session stops for timeout, exhausted quota or error.

## Model IDs verified with the model catalogue

- personal: `opencode/hy4-flash-free` (active, zero cost)
- fallbacks: `nvidia1/minimaxai/minimax-m3.1-flash`, `nvidia2/...`, `nvidia3/...` — each tied to its own credential file, no secret in the repository

## What changed

- `docs/agent-roles/keys.json`: every slot gains `preferredModel: opencode/hy4-flash-free`. The slot's original `model` stays as the key-specific fallback, so the three NVIDIA keys remain three separate sessions with their own quotas. No credential value was added.
- `scripts/dev/agent-fleet/dispatch.ts`: `fallbackModels(slot)` returns primary then fallback. Lane sessions are now spawned through `run-lane.ts`, which tries each model in order.
- `scripts/dev/agent-fleet/run-lane.ts`: runs `opencode run` with the primary model, then the fallback on non-zero exit, spawn error or a 45-minute timeout (`NAVEGO_LANE_TIMEOUT_MS`).
- `scripts/dev/agent-fleet/fallback.ts`: pure retry logic with attempt result (model, exit code, attempts, timedOut), unit-tested.

Seven failing tests were written first and watched fail, then passed. `npm test`, `npm run check` and `roles:check` are green.

## Boundary

This changes **lane workers** dispatched by the repository. The operator conversation's own model is set in the harness, outside this repository, and was not changed. If the personal route is exhausted, the fallback is the slot's own key — no slot is used to sidestep another account's limit.

## Money

Settled external revenue remains $0.00, 0 orders. A cheaper model route is an economy choice, not income.
