# DynamoDB Tables for Kalvettu MVP

Create these tables in `us-east-1` (or your chosen region).

## KalvettuAdmins

| Key | Type |
|-----|------|
| PK: `email` | String |

Phase 1 admin login (email + bcrypt password hash).

## KalvettuProfiles

| Key | Type |
|-----|------|
| PK: `profileId` | String |

**GSI OwnerIndex:** HASH `ownerUserSub`  
**GSI SlugIndex:** HASH `slug`

## KalvettuPeople

| Key | Type |
|-----|------|
| PK: `profileId` | String |
| SK: `personId` | String |

## KalvettuInvites

| Key | Type |
|-----|------|
| PK: `tokenHash` | String (SHA-256 of invite token) |

## KalvettuContributors

| Key | Type |
|-----|------|
| PK: `profileId` | String |
| SK: `userSub` | String |

## KalvettuStories

| Key | Type |
|-----|------|
| PK: `profileId` | String |
| SK: `storyId` | String |

## KalvettuMedia

| Key | Type |
|-----|------|
| PK: `profileId` | String |
| SK: `mediaId` | String |

Gallery files use a UUID `mediaId`. Private-media permission requests are stored in the same table with `mediaId` = `access#<email>` and `recordKind` = `media_access` (email, visitor type, family-tree link, status, view count). No extra table is required.

## KalvettuHistory

Audit history per memorial (who changed what, when). Writes are
best-effort in code — the app runs without this table, history just
stays empty until it is created.

| Key | Type |
|-----|------|
| PK: `memorialId` | String |
| SK: `historyId` | String (`<createdAt>_<uuid>`) |

```bash
aws dynamodb create-table \
  --table-name KalvettuHistory \
  --attribute-definitions \
    AttributeName=memorialId,AttributeType=S \
    AttributeName=historyId,AttributeType=S \
  --key-schema \
    AttributeName=memorialId,KeyType=HASH \
    AttributeName=historyId,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --region ap-southeast-2
```

## KalvettuBilling

Billing ledger for purchases, complimentary grants, quotes, webhook events
(Build 1+). Optional until billing features are used — grants still update
profile entitlement fields if this table is missing (best-effort put).

**Access patterns (catalogue v2):**
- `memorialId` + `sk = PURCHASE#{id}` — package / standalone / complimentary / grandfather
- `memorialId` + `sk = QUOTE#{id}` — upgrade quotes
- `memorialId` + `sk = WH#{eventId}` — Stripe webhook idempotency (Build 3)
- Query all items for `memorialId` → entitlement composer unions active rows

Purchases retain `catalogueVersion`, `features`, `limits` / `limitDelta`, `expiresAt`
(null = open-ended). Profile `entitlementSnapshot` is a cache only.

| Key | Type |
|-----|------|
| PK: `memorialId` | String |
| SK: `sk` | String (`PURCHASE#…`, `GRANT#…`, `QUOTE#…`, `WH#…`, `AUDIT#…`) |

```bash
aws dynamodb create-table \
  --table-name KalvettuBilling \
  --attribute-definitions \
    AttributeName=memorialId,AttributeType=S \
    AttributeName=sk,AttributeType=S \
  --key-schema \
    AttributeName=memorialId,KeyType=HASH \
    AttributeName=sk,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --region ap-southeast-2
```

Env: `DYNAMODB_BILLING_TABLE=KalvettuBilling`

## KalvettuHymnLibrary

Shared Thevaram / thothirappadalkal text pool. Admins can request new
entries; corrections to existing approved hymns require curator approval
(`HYMN_LIBRARY_CURATOR_EMAIL`, default `maithily.jenosan@gmail.com`).

| Key | Type |
|-----|------|
| PK: `hymnId` | String |

```bash
aws dynamodb create-table \
  --table-name KalvettuHymnLibrary \
  --attribute-definitions AttributeName=hymnId,AttributeType=S \
  --key-schema AttributeName=hymnId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --region ap-southeast-2
```

Env: `DYNAMODB_HYMN_LIBRARY_TABLE=KalvettuHymnLibrary`

## KalvettuTranslations

Saved English text for memorial content (biography, tributes, Tamil names,
event text). Keyed by a stable `scope` string; invalidated when the source
text hash changes. Writes are best-effort if the table is missing.

| Key | Type |
|-----|------|
| PK: `scope` | String |
| SK: `lang` | String (`en`) |

```bash
aws dynamodb create-table \
  --table-name KalvettuTranslations \
  --attribute-definitions \
    AttributeName=scope,AttributeType=S \
    AttributeName=lang,AttributeType=S \
  --key-schema \
    AttributeName=scope,KeyType=HASH \
    AttributeName=lang,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --region ap-southeast-2
```

Env: `DYNAMODB_TRANSLATIONS_TABLE=KalvettuTranslations`

## KalvettuHomeVisits

Family-only log of condolence home visits, optional photos, and vote-of-thanks tracking.

| Key | Type |
|-----|------|
| PK: `memorialId` | String |
| SK: `visitId` | String |

```bash
aws dynamodb create-table \
  --table-name KalvettuHomeVisits \
  --attribute-definitions \
    AttributeName=memorialId,AttributeType=S \
    AttributeName=visitId,AttributeType=S \
  --key-schema \
    AttributeName=memorialId,KeyType=HASH \
    AttributeName=visitId,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --region ap-southeast-2
```

Env: `DYNAMODB_HOME_VISITS_TABLE=KalvettuHomeVisits`

## KalvettuEvents

Memorial remembrance events + RSVPs. Required for the Events dashboard
and public RSVP pages.

| Key | Type |
|-----|------|
| PK: `memorialId` | String |
| SK: `eventId` | String |

```bash
aws dynamodb create-table \
  --table-name KalvettuEvents \
  --attribute-definitions \
    AttributeName=memorialId,AttributeType=S \
    AttributeName=eventId,AttributeType=S \
  --key-schema \
    AttributeName=memorialId,KeyType=HASH \
    AttributeName=eventId,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --region ap-southeast-2
```

## AWS CLI example (Profiles)

```bash
aws dynamodb create-table \
  --table-name KalvettuProfiles \
  --attribute-definitions \
    AttributeName=profileId,AttributeType=S \
    AttributeName=ownerUserSub,AttributeType=S \
    AttributeName=slug,AttributeType=S \
  --key-schema AttributeName=profileId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --global-secondary-indexes '[
    {"IndexName":"OwnerIndex","KeySchema":[{"AttributeName":"ownerUserSub","KeyType":"HASH"}],"Projection":{"ProjectionType":"ALL"}},
    {"IndexName":"SlugIndex","KeySchema":[{"AttributeName":"slug","KeyType":"HASH"}],"Projection":{"ProjectionType":"ALL"}}
  ]'
```

Repeat similarly for composite-key tables using `profileId` + sort key.
