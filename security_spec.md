# Security Specification — eDNA Explorer Firestore Rules

## 1. Data Invariants
1. **No Self-Assigned Privileges**: A user creating `/users/{userId}` can only create their own document (`userId == request.auth.uid`) with `role == 'USER'` and `status == 'active'`.
2. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot be modified after creation; `createdAt` and `updatedAt` must equal `request.time`.
3. **PII Isolation**: `/users/{userId}` contains `email`; `get` and `list` are restricted exclusively to the document owner or a verified administrator.
4. **Verified Admin Gate**: Admin privileges require `request.auth.token.email_verified == true` and either the bootstrapped admin email (`toufiq2006ahmed@gmail.com`) or a matching `/admins/{uid}` document.
5. **Strict Key Allowlisting**: Every collection enforces `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Role Escalation on Create**: `{ uid: "u1", fullName: "Attacker", email: "a@b.com", role: "ADMIN", status: "active", createdAt: serverTimestamp(), updatedAt: serverTimestamp() }` -> DENIED.
2. **Role Escalation on Update**: `{ fullName: "Attacker", role: "ADMIN", updatedAt: serverTimestamp() }` on `/users/u1` -> DENIED.
3. **Ghost Shadow Field Injection**: `{ uid: "u1", fullName: "User", email: "a@b.com", role: "USER", status: "active", isAdmin: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }` -> DENIED.
4. **Cross-User PII Read**: Authenticated `u2` attempting `get(/users/u1)` -> DENIED.
5. **Blanket User List Scrape**: Authenticated `u2` attempting `list(/users)` without owner filter -> DENIED.
6. **Admin Email Spoof Without Verification**: User with `email: "toufiq2006ahmed@gmail.com"` and `email_verified: false` accessing `/admins/u1` -> DENIED.
7. **Status Tampering by Standard User**: User updating `status: "suspended"` or `"active"` on own profile -> DENIED.
8. **Backdated Timestamp Poisoning**: User creating profile with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> DENIED.
9. **Oversized ID Poisoning**: Document ID > 128 chars or containing `/` / `$` characters -> DENIED.
10. **Oversized String Exhaustion**: `fullName` of 5,000 characters on `/users/u1` -> DENIED.
11. **Direct `/admins` Self-Grant**: Standard user writing `/admins/{ownUid}` -> DENIED.
12. **Unauthenticated Write to `/app_config/public`**: Unauthenticated or non-admin write -> DENIED.
