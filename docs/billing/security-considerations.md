# Billing Security & Privacy (Revised)

## Must

- Server-side auth for checkout, grants, exports, catalogue admin.
- Separate memorial content ACL from billing ownership ACL.
- Cross-memorial isolation (especially Legacy shared storage accounting).
- Server-side price validation; never trust client amounts.
- Stripe webhook signature on raw body; idempotent event store.
- Rate-limit checkout and grant APIs.
- Secrets in approved AWS secrets manager; test ≠ prod Stripe keys.
- Audit every entitlement mutation (actor, reason, timestamp).
- No raw cards; no PAN/CVV in logs; redact Stripe payloads in app logs.
- Storage quota protection against abuse.
- Duplicate activation prevention (paymentRef + product).
- Privacy settings survive upgrade / cancel / expiry.
- Refunds/disputes do **not** auto-delete memorial content.
- Frontend gates are UX only; backend asserts are authoritative.

## Must not

- Hardcode privileged emails for free premium.
- Activate entitlements from success URL alone.
- Expose billing prompts on public memorial/tribute pages.
- Enable production charges or automatic permanent media deletion without explicit approval.
