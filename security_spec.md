# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Campaign Ownership & Identity**: A `Campaign` document in `/campaigns/{campaignId}` must have `ownerId == request.auth.uid` on creation (by a verified Google-authenticated user), and `ownerId` and `createdAt` are immutable across all updates.
2. **Public Support Link Delivery vs. List Scraping**: Unauthenticated visitors opening `?c=<campaignId>` may `get` that single known campaign document, but `list` queries over `/campaigns` are strictly limited to `request.auth != null` with `email_verified == true` and `resource.data.ownerId == request.auth.uid || isAdmin()`.
3. **Strict Counter-Only Public Updates**: Visitors clicking or viewing a campaign may only increment `views` by `+1`, or `clicks` by `+1` (optionally with `fbclidClicks` by `+1`, `lastClickedAt`, `lastFbclid`), without altering copy, `redirectUrl`, `pixelId`, `ownerId`, or `createdAt`.
4. **Telemetry & PII Isolation**: `visit_logs` and `click_logs` contain IP/network/attribution telemetry. Unauthenticated or non-owner reads (`get` and `list`) are strictly denied. Only the parent campaign's owner (`resource.data.campaignOwnerId == request.auth.uid`) or an admin may read them.
5. **Relational Integrity on Logs**: Every `visit_logs` and `click_logs` creation must reference an existing `/campaigns/{campaignId}` document and match its `ownerId` (`campaignOwnerId`), preventing orphaned or spoofed logs.
6. **Temporal Integrity & String/Array Bounds**: All `createdAt`, `updatedAt`, and `timestamp` fields are validated against `request.time`. All strings have strict `.size()` upper bounds and `bubbles` is capped at `<= 10` elements with element validation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Campaign Create**: Anonymous/null auth tries `setDoc(doc(db, 'campaigns/hack1'), {...})` -> `PERMISSION_DENIED`.
2. **Unverified Email Admin Spoof**: Token with `email: 'k9258479@gmail.com'` and `email_verified: false` tries to list `/campaigns` or read `/visit_logs` -> `PERMISSION_DENIED`.
3. **Owner Hijack on Create**: Authenticated user A tries to create a campaign with `ownerId: 'user_B'` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Create**: Authenticated user tries to create a campaign with an extra key `isAdminApproved: true` -> `PERMISSION_DENIED`.
5. **ID Poisoning**: Attempt to `get` or `create` `/campaigns/${'a'.repeat(300)}` or `/campaigns/bad$id` -> `PERMISSION_DENIED`.
6. **Public Redirect Tampering via Counter Update**: Unauthenticated visitor tries to update `views: existing.views + 1` AND `redirectUrl: 'https://evil.com'` -> `PERMISSION_DENIED`.
7. **Counter Inflation Attack**: Unauthenticated visitor tries to update `clicks: existing.clicks + 1000` -> `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: Owner tries to change `ownerId` or `createdAt` during an update -> `PERMISSION_DENIED`.
9. **Client Timestamp Spoofing**: Owner tries to set `updatedAt` to a past timestamp instead of `request.time` -> `PERMISSION_DENIED`.
10. **Blanket List Scraping on Campaigns**: Authenticated user B runs `getDocs(collection(db, 'campaigns'))` without `where('ownerId', '==', B.uid)` -> `PERMISSION_DENIED`.
11. **PII / Telemetry Read by Non-Owner**: Authenticated user B tries to `get` or `list` `visit_logs` belonging to user A -> `PERMISSION_DENIED`.
12. **Orphaned / Oversized Visit Log**: Client tries to insert a `visit_logs` entry pointing to a non-existent `campaignId` or with a 5KB `reason` string -> `PERMISSION_DENIED`.
