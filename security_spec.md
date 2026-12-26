# BRINZAA Firestore Security Spec

## 1. Data Invariants
1. Public visitors may read `settings/store`, `categories`, `products`, `faqs`, and `reviews` where `status == "approved"`.
2. Public visitors may submit `reviews` strictly with `status == "pending"`; only verified admins may approve, reject, or delete reviews.
3. Public visitors and signed-in customers may create `orders` strictly with `order_status == "pending"` and `payment_status == "pending"`. Clients can NEVER mark an order `"paid"` or `"delivered"`.
4. Full order documents (`orders/{orderId}`) contain PII (name, phone, email, address) and are strictly readable only by verified admins or the authenticated owner (`user_id == request.auth.uid`).
5. Public order tracking (`order_tracking/{trackingKey}`) allows `get` only (no `list`) and contains zero PII (no name, phone, email, or street address).
6. Contact messages (`contact_messages`) and newsletter subscribers (`newsletter_subscribers`) allow public `create` only; only verified admins can `get`, `list`, or `delete`.
7. Saved addresses (`users/{userId}/addresses/{addressId}`) are strictly owner-only.
8. Admin privileges are verified strictly via `request.auth.token.email_verified == true` matching the bootstrapped owner email or an existing document in `/admins/{uid}`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Fake Paid Order**: `POST /orders` with `payment_status: "paid"` → DENIED.
2. **Skipped Order Status**: `POST /orders` with `order_status: "delivered"` → DENIED.
3. **Shadow Field Injection**: `POST /orders` with extra field `isAdmin: true` → DENIED.
4. **Fake Approved Review**: `POST /reviews` with `status: "approved"` → DENIED.
5. **PII Order Scraping**: `LIST /orders` as anonymous or non-owner user → DENIED.
6. **Tracking Scraping**: `LIST /order_tracking` as anonymous user → DENIED.
7. **Self-Assigned Admin**: `CREATE /admins/{myUid}` as non-admin → DENIED.
8. **Spoofed Unverified Email Admin**: `UPDATE /settings/store` with matching email and `email_verified: false` → DENIED.
9. **Contact Inbox Leak**: `LIST /contact_messages` as customer → DENIED.
10. **Newsletter Leak**: `LIST /newsletter_subscribers` as customer → DENIED.
11. **Oversized ID Poisoning**: `CREATE /reviews/{150-char-invalid-id}` → DENIED.
12. **Negative Total Manipulation**: `POST /orders` with `total_pkr: -500` or `items: []` → DENIED.
