# Usage-Based Billing Demo (TypeScript, In-Memory)

This is my take on the usage-based billing exercise. It's a small system that takes in
usage events (think: cloud resource usage per user), prices them based on which service
they belong to, and spits out an invoice for a given billing period.

## How I approached it

- **Money handling:** I didn't want to touch floating point for anything money-related,
  so all amounts are stored and calculated as integer cents through a `Money` class.
  Rounding happens once per line item, not per unit, so it doesn't compound.
- **Pricing extensibility:** each pricing model (flat, tiered, subscription+overage) is
  its own strategy class behind a common interface, and a registry resolves which one to
  use based on config. This means adding a new pricing model later is just: write the
  class, register it, add a config entry — nothing in the existing pricing code has to
  change.
- **Config over hardcoding:** all the actual rates, tiers, and quotas live in
  `src/config.ts`, not buried inside the pricing logic itself.
- **Out-of-order events:** usage events aren't guaranteed to arrive in order, so the
  store filters by timestamp range rather than relying on the order things were inserted
  in. I also added a test that records the same events in two different orders and checks
  the resulting invoice is identical either way.

## Project structure

- `src/types.ts` — shared types for events, invoices, pricing config, etc.
- `src/money.ts` — the integer-cent `Money` class.
- `src/usageStore.ts` — `UsageStore` interface + the in-memory implementation.
- `src/pricing/strategy.ts` — the common interface all pricing strategies implement.
- `src/pricing/flatPerUnit.ts` — flat per-unit pricing (e.g. storage).
- `src/pricing/tiered.ts` — tiered pricing; aggregates the user's total usage for the
  period first, then applies the tier bands to that total (not per individual event).
- `src/pricing/subscriptionOverage.ts` — base fee + overage once you go past an included
  quota.
- `src/pricing/registry.ts` — maps a config `type` string to the right strategy, and
  throws a clear error if it sees a service type it doesn't recognize.
- `src/config.ts` — sample pricing config covering all three models.
- `src/invoice.ts` — pulls usage for a user + period, groups it, hands it off to the
  right strategy, and assembles the final invoice. Doesn't know or care how any
  individual strategy calculates its price.
- `src/driver.ts` — demo script: two users, usage across all three services (inserted
  out of order on purpose), one invoice printed to the console.
- `src/tests.ts` — a handful of tests using Node's built-in `assert`, no test framework.

## Running it

```bash
npm install
npm run test
npm run demo
```

## Adding a new pricing model

Say you needed to add a graduated-with-cap model:

1. Write a new class in `src/pricing/` that implements `PricingStrategy`.
2. Add whatever config shape it needs to the types in `src/types.ts`.
3. Register it in `src/pricing/registry.ts`.
4. Add a service entry in `src/config.ts` using the new type.

`InvoiceGenerator` doesn't need to change at all — it just asks the registry for a
strategy and uses whatever comes back.

## What I'd do differently with more time

- Add real input validation — right now it assumes quantities are sane, tiers are sorted
  properly, units are consistent, etc. In a real system I'd want this to fail loudly on
  bad input rather than silently miscalculate.
- Swap the in-memory store for a real database behind the same `UsageStore` interface —
  that was the whole point of designing it as an interface in the first place.
- Think harder about rounding policy for edge cases — right now it's round-half-up, once
  per line item, but a real billing system would probably need this spelled out more
  formally and possibly configurable per service.
- More tests — the current set covers the cases I thought mattered most (boundaries,
  tier splits, overage, ordering), but a production system would want a lot more,
  including tests around malformed config.
