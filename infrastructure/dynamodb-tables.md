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
