# EduBehavior 360 — Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict RBAC Scope**:
   - Parents (`PARENT`) can ONLY read (`get`/`list`) student profiles, violation records, interventions, commitments, positive records, alerts, and notifications where `resource.data.parentUserId == request.auth.uid` or `resource.data.recipientId == request.auth.uid`.
   - Subject Teachers (`GVBM`) can ONLY read records they created (`reporterId == request.auth.uid`) and cannot alter violation code points or system settings.
   - Homeroom Teachers (`GVCN`) can manage records and interventions for students where `homeroomTeacherId == request.auth.uid`.
   - Admins (`ADMIN`) have full read/write access across school collections.
2. **PII Isolation**:
   - User accounts (`/users/{userId}`) containing `email` are readable ONLY by `isOwner(userId)` or `isAdmin()`.
   - Student contact PII (`/students/{studentId}/private/{docId}`) is readable ONLY by `isAdmin()`, the student's homeroom teacher, or the student's linked parent.
3. **Immutable Audit Trail**:
   - `/auditLogs/{logId}` documents are append-only (`update` and `delete` strictly denied for everyone, including admins).
4. **No Self-Privilege Escalation**:
   - Users cannot self-assign `role: 'ADMIN'` or modify their own `role` / `status` field.
5. **Terminal State Protection**:
   - `CANCELLED` violation records and `RESOLVED` alerts cannot be modified by non-admin users.
6. **Temporal & Structural Integrity**:
   - Every create validates `createdAt == request.time`, `createdBy == request.auth.uid`, strict key allowlists (`hasAll` + `hasOnly`), bounded string sizes, and valid document IDs (`^[a-zA-Z0-9_\-]+$`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Self-Admin Escalation**: Creating `/users/{uid}` with `{ role: "ADMIN" }` as a non-admin user.
2. **Role Tampering**: Updating `/users/{uid}` changing `role` from `"PARENT"` to `"ADMIN"`.
3. **Parent Cross-Student Snooping**: Parent `uid-parent-1` attempting `get` or `list` on `/students/stu-other` where `parentUserId == "uid-parent-2"`.
4. **PII Blanket Leak**: Teacher `uid-gvbm-1` attempting `get` on `/users/uid-parent-1` to harvest parent email.
5. **Shadow Field Injection**: Creating a `violationRecord` with an unauthorized ghost field `isAutoExpelled: true`.
6. **ID Poisoning**: Creating `/violationRecords/../../../evil_1500_char_id` with invalid characters or length > 128.
7. **Timestamp Spoofing**: Creating a `violationRecord` with client-forged `createdAt` instead of `request.time`.
8. **Teacher Point Tampering**: `GVBM` attempting to update `/violationCodes/L1-01` to change `points` from `2` to `50`.
9. **Terminal State Bypass**: Non-admin attempting to edit a `violationRecord` whose `status == "CANCELLED"`.
10. **Audit Log Deletion/Tampering**: Any user (even Admin) attempting to `update` or `delete` `/auditLogs/{logId}`.
11. **Unverified Email Spoofing**: Request claiming `email: "phanthithutrang7@gmail.com"` with `email_verified: false`.
12. **Value Poisoning on Whitelisted Update**: Parent updating `parentFeedback` on a violation record with a 50KB string or non-string boolean.
