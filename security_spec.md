# AmchiPDF Firestore Security Specification

## Collections
1. `/users/{userId}` — Owner-only profile & theme preference (no PDF file contents, no email PII stored).
2. `/users/{userId}/favorites/{toolId}` — Owner-only favorite tool bookmarks.
3. `/users/{userId}/recent/{toolId}` — Owner-only recently opened tools for cross-device resume.

## Security Invariants
- **Default Deny**: Catch-all `match /{document=**} { allow read, write: if false; }` is declared first.
- **Verified Identity**: All writes require `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
- **Owner Isolation**: Both `get` and `list` verify `request.auth.uid == userId` AND `resource.data.ownerId == request.auth.uid`. Zero cross-user reads or public lists.
- **Strict Field Whitelist**: Every create/update verifies `keys().hasAll(...)` and `keys().hasOnly(...)`. Updates also enforce `affectedKeys().hasOnly(...)`.
- **Immutable Anchors**: `ownerId`, `createdAt`, and `toolId` cannot be altered on update.
- **Safe Strings & URLs**: All string lengths are bounded; `photoURL` allows empty string or `https://`; `slug` must begin with `/` and contain only URL-safe characters.
- **Server Timestamps**: `createdAt`, `updatedAt`, and `lastUsedAt` must equal `request.time`.
- **Path-Safe IDs**: `userId` and `toolId` are validated with `isValidId()`.

## Dirty Dozen Attack Matrix (Denied)
1. Unauthenticated read/write to any `/users/**` document.
2. User A reading or listing User B's `/favorites` or `/recent`.
3. User A creating `/users/{userB}/favorites/merge-pdf` with `ownerId: userB`.
4. Unverified account (`email_verified == false`) attempting to write preferences or favorites.
5. Client spoofing `createdAt` or `lastUsedAt` in the past or future instead of `request.time`.
6. Client mutating `ownerId` or `createdAt` via `update`.
7. Client injecting extra arbitrary fields (e.g., `role: "admin"`, `isAdmin: true`, `pdfBytes`).
8. Client writing invalid `theme` outside `['light', 'dark']`.
9. Client writing `photoURL` with `javascript:` or `data:` URI scheme.
10. Client writing oversized `displayName` (> 120 chars) or `title` (> 100 chars).
11. Client writing malformed `toolId` containing traversal/special chars.
12. Client writing arbitrary root collections like `/admins/me` or `/public/leak`.
