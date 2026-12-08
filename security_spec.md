# Security Specification — Dodum (돋움) Firestore Rules

## 1. Data Invariants
1. **Owner-Only PII Isolation**: A user's profile document (`/users/{userId}`) contains PII (`name`, `email`). Only the authenticated user whose `request.auth.uid == userId` may read (`get`), create, update, or delete their own profile. Collection-wide `list` on `/users` is denied.
2. **Identity Binding**: Every `UserProfile` document must bind `uid == request.auth.uid == userId`. Every `ChatMessage` document under `/users/{userId}/messages/{messageId}` must bind `userId == request.auth.uid == userId` and verify the parent `/users/{userId}` document exists and is owned by `request.auth.uid`.
3. **Immutable Audit & Ownership Fields**: `uid`, `provider`, `joinedAt`, and `createdAt` on `/users/{userId}` are immutable after creation. `userId` and `createdAt` on `/users/{userId}/messages/{messageId}` are immutable; chat messages cannot be edited in place (`allow update: if false`).
4. **Temporal & Volumetric Integrity**: `createdAt` and `updatedAt` must equal `request.time`. All string lengths and document IDs are strictly bounded (`isValidId`, `.size()` checks).
5. **No Shadow Fields**: Strict `keys().hasAll(...)` and `keys().hasOnly(...)` on create, and `diff(existing()).affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-User Profile Read**: User B (`uid: "userB"`) reads `/users/userA`.
2. **User Collection Enumeration (`list`)**: User A lists `/users`.
3. **Identity Spoofing on Create**: User A creates `/users/userA` with `uid: "userB"`.
4. **Shadow Field Injection on Create**: User A creates `/users/userA` with extra field `isAdmin: true`.
5. **Client-Forged Timestamp on Create**: User A creates `/users/userA` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
6. **Immutable Field Tampering on Update**: User A updates `/users/userA` changing `provider` or `joinedAt` or `createdAt`.
7. **Value Poisoning on Update**: User A updates `/users/userA` with `name` exceeding 50 chars or invalid `email` pattern.
8. **Oversized Document ID Poisoning**: User A writes to `/users/userA/messages/${"a".repeat(200)}`.
9. **Cross-User Message Read/Write**: User B reads or writes `/users/userA/messages/msg1`.
10. **Orphan Message Write**: User A writes `/users/userA/messages/msg1` when parent `/users/userA` does not exist.
11. **Invalid Message Role**: User A creates message with `role: "system"` instead of `"user"` or `"model"`.
12. **Message Mutation Attack**: User A attempts `update` on `/users/userA/messages/msg1`.
