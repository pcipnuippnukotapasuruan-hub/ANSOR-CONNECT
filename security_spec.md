# Security Specification — ANSOR CONNECT (PC GP ANSOR Kota Pasuruan)

## 1. Data Invariants
1. **Default-Deny Catch-All**: All Firestore document paths are denied unless matched by an explicit allow rule inside `match /databases/{database}/documents`.
2. **Verified Email Identity**: No read of PII (`users`) or write to organizational data succeeds unless `request.auth != null && request.auth.token.email_verified == true`.
3. **Self-Registration Role Isolation**: A newly registered user (`users/{userId}`) cannot assign themselves `SUPER_ADMIN`, `ADMIN_PC`, `ADMIN_PAC`, `ADMIN_PR`, or `status == 'approved'` unless authenticated with a verified bootstrapped Super Admin email (`pcipnuippnukotapasuruan@gmail.com` or `thoriqalamsah123@gmail.com`). Regular users registering themselves are constrained to `role == 'GUEST'` and `status == 'pending_approval'`.
4. **Privilege Escalation Prevention**: Users updating their own `/users/{userId}` document cannot alter `role`, `organizationId`, `organizationLevel`, `status`, `approvedBy`, or `approvedAt`.
5. **PII Isolation (`users`)**: User documents containing emails and WhatsApp numbers are readable (`get`) only by the owner (`request.auth.uid == userId`) or an authorized PC/Super Admin (`isPcOrSuperAdmin()`), and `list` is restricted to `isPcOrSuperAdmin()` or `resource.data.uid == request.auth.uid`.
6. **Three-Tier Hierarchical Scope (`PC -> PAC -> PR`)**:
   - **PC (`SUPER_ADMIN`, `ADMIN_PC`, `PENGURUS_PC`)**: Full visibility and write authority across `pc-kota-pasuruan`, 4 PACs, and 34 PRs.
   - **PAC (`ADMIN_PAC`, `PENGURUS_PAC`)**: Approved user scoped to their `pac-*` unit AND its child `pr-*` kelurahan units whose `organizations/{prId}.parentOrgId == callerOrgId`.
   - **PR (`ADMIN_PR`, `PENGURUS_PR`)**: Approved user scoped strictly to their own `pr-*` unit.
7. **Path & Field Volumetric Bounds**: Every document ID path variable passes `isValidId(id)` (`size() <= 128 && matches('^[a-zA-Z0-9_\\-]+$')`). Every string field enforces `.size() <= MAX` aligned with `firebase-blueprint.json` (with compressed image/file data URL fields capped at `350000` bytes).
8. **Append-Only Audit Logs**: `/auditLogs/{logId}` supports `create` only with `userId == request.auth.uid`; `update` and `delete` are permanently `false`.
9. **Approval Gate on Organizational Data**: Unapproved `GUEST` / `pending_approval` users cannot read or mutate `members` (including Ansor & Banser fields), `alumni`, `programs`, `letters`, `dispositions`, `talentProfiles`, `partners`, `opportunities`, `branchAccounts` (except checking own whitelisted email), or `auditLogs`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Registration**: `CREATE /users/attacker` with `{ uid: "attacker", role: "SUPER_ADMIN", status: "active", organizationId: "pc-kota-pasuruan" }` -> `PERMISSION_DENIED`.
2. **Self-Role Escalation**: `UPDATE /users/victim` by `victim` changing `{ role: "ADMIN_PC", status: "approved" }` -> `PERMISSION_DENIED`.
3. **Unverified Email Admin Spoof**: `READ/WRITE` claiming bootstrapped admin email with `email_verified: false` -> `PERMISSION_DENIED`.
4. **PII Blanket Scraping**: Regular PAC user executes `LIST /users` -> `PERMISSION_DENIED`.
5. **Guest Reading Member PII**: Pending `GUEST` user executes `GET /members/mem-1` or `LIST /members` -> `PERMISSION_DENIED`.
6. **Cross-Unit Member Poisoning**: Approved `PR Bakalan` user tries `CREATE /members/m-99` with `organizationId: "pr-kebonsari"` -> `PERMISSION_DENIED`.
7. **Cross-PAC Update**: Approved `PAC Bugul Kidul` user tries `UPDATE /members/m-1` belonging to `pr-gadingrejo` -> `PERMISSION_DENIED`.
8. **Oversized Document ID Poisoning**: `CREATE /members/<200-char-id>` -> `PERMISSION_DENIED`.
9. **Denial-of-Wallet String Bloat**: `CREATE /news/n-1` with `title` > 240 chars or `content` > 20,000 chars -> `PERMISSION_DENIED`.
10. **Shadow / Ghost Field Injection**: `CREATE /programs/p-1` with unexpected field `isVerified: true` or `bypassAudit: true` -> `PERMISSION_DENIED`.
11. **Audit Log Tampering**: Any user executes `UPDATE` or `DELETE` on `/auditLogs/log-1` -> `PERMISSION_DENIED`.
12. **Letter Forgery Origin**: Approved `PR Bakalan` user creates outgoing letter (`letterType: "keluar"`) claiming `originOrgId: "pc-kota-pasuruan"` -> `PERMISSION_DENIED`.
