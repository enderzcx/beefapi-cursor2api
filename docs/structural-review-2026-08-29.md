# Structural Review — Agent v1 promotion baseline

Reviewed snapshot: `AstroQore/cursor2api@23544e4cf6119e3d83307f043c89e284ba69ce33`.

Verdict: **REPAIR**. The direct Agent v1 transport is a viable promotion
candidate, but the reviewed snapshot is not release-ready.

## Findings

### P1 — semantic completion was owned by `turnEnded`, not the transport terminal

`src/cursor/session.ts` returned success as soon as `turnEnded` arrived. A later
Connect end-stream error was discarded when the generator closed its H2 session.
The retained regression sends `turnEnded` followed by an `internal` trailer and
requires the turn to fail.

### P1 — compatibility history duplicated Cursor conversation state

Every HTTP request created a new conversation and tool continuation was driven by
a synthetic user prompt. This is not equivalent to Cursor checkpoint/resume and
must not become the long-lived state owner. Durable conversation/checkpoint
ownership remains required before promotion.

### P1 — account pool advertised failover that the request path did not invoke

`markFailure` and `markSuccess` had no callers, so upstream failures neither cooled
an account nor retried another one. Concurrent near-expiry requests also refreshed
the same credential independently and wrote through one fixed temporary path.
Singleflight refresh and collision-free atomic writes are now regression locked;
request-level failover remains open.

### P1 — the declared test command executed zero tests

The package referenced `test/*.test.ts` while the reviewed snapshot contained no
test directory. Promotion requires deterministic protocol, compatibility, auth,
and lifecycle tests plus live conformance receipts.

### P1 — strong system-message semantics are unavailable to an ordinary account

Both global Cursor rules and `cloud_rule` were tested with a live dedicated Cursor
account. A conflicting later user message still won. The gateway may preserve
system/developer text as best-effort Cursor rules, but must not claim OpenAI or
Anthropic system-priority equivalence.

## Evidence

- Live model catalogue: 204 models.
- Representative text: Composer 2.5, Claude Sonnet 5, GPT-5.6 Sol, Grok 4.6.
- One real caller-side MCP tool call and result continuation.
- Red/green terminal-trailer regression.
- Red/green concurrent refresh regression.
- TypeScript typecheck and ESM build.

## Remaining release gates

- Persistent checkpoint/conversation ownership and cold rebuild.
- Real account cooldown/failover wiring.
- Anthropic Messages and OpenAI Responses, including streaming and tools.
- Windows client-local workspace proof through released clients.
- Receipt/idempotency integration and full `beefapi-conformance` matrix.
- AGPL source-offer and Cursor terms review before public network service.
