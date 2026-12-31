# Security Specification — Medical Store & Shop Owner Admin Panel

## 1. Data Invariants
1. **Master Source of Truth**: `/shops/{shopId}` owns all storefront configuration, regulatory licences, pharmacist details, and toggles. Subcollections `/shops/{shopId}/medicines/{medicineId}` and `/shops/{shopId}/assets/{assetId}` require the parent `/shops/{shopId}` to exist on write (or be created atomically in the same batch via `existsAfter`).
2. **Public Storefront vs. Admin Write Control**:
   - Anyone (unauthenticated customers scanning the QR code or visiting the storefront) can read `/shops/{shopId}`, list/get `/shops/{shopId}/medicines/{medicineId}`, and get `/shops/{shopId}/assets/pharmacist_photo` (only when the shop document has `consent == true`).
   - Only a **verified admin** (`isVerifiedAdmin()`) can create, update, or delete `/shops/{shopId}`, medicines, or shop assets.
3. **Email Verification Guard**: Bootstrapped admin email matching (`sanchit56541220@gmail.com`) strictly requires `request.auth.token.email_verified == true`.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot change after creation; `createdAt` (on create) and `updatedAt` (on create and update) must strictly equal `request.time`.
5. **No Shadow Fields & Bounded Strings**: Every document write validates exact keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), strict types, bounded string lengths, non-negative numeric quantities, and `rx in ['Yes', 'No']`.
6. **Zero Client Admin Self-Grant**: `/admins/{uid}` denies all client writes (`create`, `update`, `delete`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Shop Update**: `{ "name": "Hacked Store" }` to `/shops/default` with `auth: null`.
2. **Non-Admin Signed-In Medicine Create**: Valid medicine payload written by `otheruser@example.com`.
3. **Unverified Admin Email Spoof**: Write to `/shops/default` with `email: "sanchit56541220@gmail.com"` and `email_verified: false`.
4. **Shadow Field Injection on Create**: Medicine payload with extra key `"isDiscounted": true`.
5. **Shadow Field Injection on Update**: Update to `/shops/default` adding `"role": "superadmin"`.
6. **ID Poisoning**: Medicine create with 200-character document ID containing spaces or `$`.
7. **Oversized String Exhaustion**: Shop update with `licences` string > 500 characters.
8. **Negative Quantity Poisoning**: Medicine update with `qty: -50`.
9. **Invalid Enum Value**: Medicine create with `rx: "Maybe"`.
10. **Forged Client Timestamp**: Shop create with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
11. **Owner ID Hijack**: Shop update changing `ownerId` to a different UID.
12. **Self-Granted Admin Record**: Client write `{ "enabled": true }` to `/admins/{callerUid}`.
13. **Oversized Asset Blob**: Upload to `/shops/default/assets/pharmacist_photo` with non-image prefix or `dataUrl.size() > 150000`.
14. **Photo Privacy Bypass**: Unauthenticated `get` on `/shops/default/assets/pharmacist_photo` when parent shop document has `consent == false`.
