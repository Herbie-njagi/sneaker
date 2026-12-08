# Security Specification — HavenFits254

## 1. Data Invariants
1. **Admin-Only Catalog Mutations**: Only verified store administrators (`request.auth.token.email_verified == true` matching bootstrapped admin emails or `/admins/{uid}`) may create, update, or delete `/products/{productId}`, `/productImages/{productId}`, `/siteContent/storefront`, and `/siteMedia/hero` documents.
2. **Active Visibility Gate & Order PII Isolation**: Unauthenticated and non-admin shoppers may only read or list `/products` and `/productImages` where `resource.data.active == true`, and read single fixed docs `/siteContent/storefront` and `/siteMedia/hero` (with `list` disabled). Customer `/orders/{orderId}` contain PII (`customerName`, `phone`, `address`) and are strictly readable (`get`, `list`), updatable, and deletable ONLY by verified admins.
3. **Strict Schema & Bounds**: Every `/products/{productId}`, `/productImages/{productId}`, and `/orders/{orderId}` document must pass strict validation helpers enforcing `keys().hasAll(...)`, `keys().hasOnly(...)`, positive KSh pricing (`500 <= price <= 500000`), bounded `items` arrays (`1 <= size <= 20`), initial order `status == 'new'`, and explicit string `.size()` limits.
4. **No Orphaned Product Images**: Creating `/productImages/{productId}` requires `existsAfter(/databases/$(database)/documents/products/$(productId))` so images cannot be orphaned outside the catalog.
5. **Immutable Audit Fields & Server Timestamps**: `id` must match `{productId}` and cannot change; `createdAt` is immutable and must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update; `updatedBy` must equal `request.auth.uid`.
6. **No Self-Promoted Admins**: Non-admin users cannot read, list, create, update, or delete `/admins/{adminId}` records (except reading their own UID doc if it exists).

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Product Create**: `auth = null` attempting `create /products/fake-pair` -> `PERMISSION_DENIED`.
2. **Non-Admin Authenticated Create**: Signed-in customer (`customer@gmail.com`) attempting `create /products/fake-pair` -> `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: User with `email = 'herbertnjagi24@gmail.com'` and `email_verified = false` -> `PERMISSION_DENIED`.
4. **Self-Promotion to Admin**: Customer attempting `set /admins/<customerUid>` with `{ role: 'admin' }` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Admin sending `isFeatured: true` or `discountPercent: 90` on product/image create/update -> `PERMISSION_DENIED`.
6. **Negative or Zero Price**: Admin sending `price: -500` or `price: 0` -> `PERMISSION_DENIED`.
7. **Invalid Category Enum**: Admin sending `category: 'Watches'` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Document path `/products/bad$id!` or mismatched `data.id != productId` -> `PERMISSION_DENIED`.
9. **Oversized String Exhaustion**: Admin sending `description` > 400 chars or `dataUrl` > 250,000 chars -> `PERMISSION_DENIED`.
10. **SVG / Script Data URL Injection**: Admin uploading `data:image/svg+xml;base64,...` into `/productImages/{productId}` -> `PERMISSION_DENIED`.
11. **Orphaned Image Create**: Admin creating `/productImages/orphan` without a matching `/products/orphan` document -> `PERMISSION_DENIED`.
12. **Reading Hidden / Inactive Products or Images**: Non-admin attempting `get /products/hidden-pair` or `get /productImages/hidden-pair` where `active == false` -> `PERMISSION_DENIED`.
