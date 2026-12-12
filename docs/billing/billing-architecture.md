# Billing Architecture (Revised)

## Separation of concerns

| System | Responsibility |
|--------|----------------|
| **Stripe** | Collect payment; subscriptions; invoices; refunds/disputes |
| **Kalvettu entitlement engine** | Decide feature/quota access from active purchases + Free base |
| **Memorial admin** | Permissions to edit memorial content |
| **Billing ownership** | Who may buy/cancel for a memorial or billing account |

Never activate paid features from a success URL alone.

## Billing model enum

```
FREE_FOREVER
ANNUAL_SUBSCRIPTION
ONE_TIME_FIXED_TERM
ONE_TIME_SERVICE
PER_EVENT
STORAGE_ADDON
HOSTING_EXTENSION
PHYSICAL_PRODUCT
COMPLIMENTARY
```

## Multi-purchase memorial example

```
Memorial M (Free forever base)
  + PURCHASE gallery_500mb (expires T1)
  + PURCHASE venue_qr event E1 (expires after event window)
  + PURCHASE book_designer_1y (expires T2)
  + STORAGE_ADDON 1gb (expires T3)
```

`getEffectiveEntitlements(M)` unions features and sums storage; `hasFeature('kalvettuBook')` true until T2 even if gallery expired.

## Entitlement service surface

- `getEffectiveEntitlements(memorialId)`
- `hasFeature` / `assertFeatureAccess`
- `getActivePurchases` / `getActiveAddOns`
- `getStorageAllowance` / `getStorageUsage` / `assertQuotaAvailable`
- `getHostingExpiry` (per package commitment; Free has none)
- `getAvailableUpgrades` / `calculateUpgradeQuote`
- `getEventEntitlements(eventId)`

## Identity model

```
User account
  └── BillingAccount (optional; required for Legacy pool)
        └── Memorial slots / shared storage
Memorial
  ├── ownerUserSub
  ├── invited admins (permissions)
  └── entitlements[] (purchases, grants, grandfather)
```

Invited admins do not pay. Future: transfer ownership + billing responsibility.

## Package products vs SKUs

Each package may expose **two Stripe prices**: `annual` and `one_time_fixed_term`.  
Standalones are separate products with their own billing model.

## Provisional code note

Current `EntitlementsService` resolves a **single** snapshot. Revised Build 1 must replace with a **composer** over Free base + active rows in `KalvettuBilling` (+ profile grandfather blob for migration).
