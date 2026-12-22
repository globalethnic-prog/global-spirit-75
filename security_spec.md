# Security Specification — Global Spirit 75 Visitor Analytics

## Scope & Access Model
Global Spirit 75 is a public online radio station. Listeners do **not** sign in to listen or be counted in the real-time visitor counter. All three collections store only aggregate/anonymous traffic metrics with **zero PII** (no IP addresses, no emails, no user IDs, no cookies stored in Firestore).

## Data Invariants
1. `visitor_stats/global`: Only document ID `global` is allowed. `totalVisits` must start at `1` on create and increment by **exactly `+1`** on update. `updatedAt` must equal `request.time`. Deletes are forbidden.
2. `visitor_countries/{countryCode}`: `countryCode` must match `^[A-Z]{2}$` and equal the document ID. `visits` must start at `1` on create and increment by **exactly `+1`** on update. `countryCode` is immutable. `countryName` length is bounded (`1..64`). `updatedAt` must equal `request.time`. Deletes are forbidden.
3. `visitor_presence/{sessionId}`: `sessionId` must match `^[a-zA-Z0-9_-]{8,64}$` and equal the document ID. `countryCode` must match `^[A-Z]{2}$`. `countryName` length is bounded (`1..64`). `lastSeen` must equal `request.time`. `sessionId` is immutable on update. Deletes are allowed only for a valid `sessionId` so closing tabs can remove their own presence doc.
4. No shadow/ghost fields are allowed on any document (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).

## Dirty Dozen Adversarial Payloads (Must All Be Denied)
1. **Shadow field on global create**: `{ totalVisits: 1, updatedAt: now, isAdmin: true }` → DENIED (`hasOnly`).
2. **Jump global counter by +1000**: update `visitor_stats/global` with `totalVisits: existing + 1000` → DENIED (`== existing + 1`).
3. **Decrement / reset global counter**: update `visitor_stats/global` with `totalVisits: 0` → DENIED.
4. **Client-forged timestamp on global update**: `{ totalVisits: existing + 1, updatedAt: "2020-01-01" }` → DENIED (`== request.time`).
5. **Wrong global doc ID**: create `visitor_stats/other` → DENIED (`statId == 'global'`).
6. **Delete global counter**: delete `visitor_stats/global` → DENIED (`allow delete: if false`).
7. **Invalid country code path**: create `visitor_countries/greece` or `visitor_countries/gr` → DENIED (`^[A-Z]{2}$`).
8. **Country code mismatch**: create `visitor_countries/GR` with `countryCode: "US"` → DENIED.
9. **Country visits poisoning**: update `visitor_countries/GR` with `visits: existing + 50` or string `"50"` → DENIED.
10. **Oversized countryName**: create `visitor_countries/GR` with 200-char `countryName` → DENIED (`size <= 64`).
11. **Malformed/poisoned sessionId**: create `visitor_presence/x` or 200-char ID → DENIED (`size 8..64`).
12. **Stale/spoofed presence timestamp or extra PII field**: create `visitor_presence/abc12345` with `{ ..., email: "a@b.com" }` or non-server `lastSeen` → DENIED.
