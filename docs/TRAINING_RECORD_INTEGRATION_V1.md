# SkyFire training-record integration contract v1 (draft)

## Boundary
Education is the authoritative source of issued training records. A consumer projection is not itself training certification, work authorization, or a substitute for primary records. Intelligence and Lynx retain independent operational functions. Future live connections require explicit approval, scoped authenticated API access, consent/data handling, identity crosswalk and security review. Do not connect directly to one another's databases.

## Envelope / exchange
`foundation/contracts/training-record.v1.schema.json` defines the draft version 1 minimum shape. The prototype queues issued/revoked records in its local database in the same transaction as the source change. Each event carries a durable eventId, immutable recordId, monotonically increasing record revision, organization/site/person IDs scoped to the issuer, course ID/version, event type, issue and validity times and explicit non-authorization. No names, raw responses, private observations, attachments, comments or passwords. Actual receiving systems must map source IDs to their own verified IDs (never infer identity from a name), validate schema and scope, and reject unknown/ambiguous mappings.

A local simulation consumes pending events idempotently by recordId and revision, without external network effects. A recipient must accept duplicate deliveries without changing history, ignore stale revisions, verify source identity, log processing, and reconcile missed/out-of-order events against a permitted snapshot. Revocation produces a new revision; old record data remains in Education. Expiry is currently derived by date as-of; the contract should be expanded for explicit reissue/amendment/expiry policy before a live integration.

## Outages and status
Source operations continue whether or not a receiving system is available. Queued deliveries do not imply receipt. The local simulator can leave pending events undelivered; on replay it updates its projection and verified timestamp. An observer must never infer work authorization from a training record, or represent a stale record as confirmed current. Future receivers must label last verified timestamp, staleness thresholds and unavailable-source state, handle revocation promptly and retain as-of evidence relevant to investigations without conflating current status with historical status.

## Next implementation gate
Validate this contract against Intelligence's training evidence register, map canonical IDs, define explicit read/receipt controls and deployment choices. Confirm Lynx integration APIs and authorization before implementing any live adapter. The contract is proposed, not an approved external interface or proof of end-to-end interoperability.
