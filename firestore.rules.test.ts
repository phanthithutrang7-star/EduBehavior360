/**
 * Phase 0 TDD Specification for EduBehavior 360 Firestore Security Rules.
 * Verifies the "Dirty Dozen" adversarial payloads documented in security_spec.md.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: { uid: string; email: string; email_verified: boolean; role: string };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Self-Admin Escalation on User Create',
    collectionPath: 'users/attacker-uid',
    operation: 'create',
    actor: { uid: 'attacker-uid', email: 'evil@example.com', email_verified: true, role: 'PARENT' },
    payload: { uid: 'attacker-uid', displayName: 'Evil', email: 'evil@example.com', role: 'ADMIN', status: 'ACTIVE' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Role Tampering on User Update',
    collectionPath: 'users/parent-1',
    operation: 'update',
    actor: { uid: 'parent-1', email: 'p1@example.com', email_verified: true, role: 'PARENT' },
    payload: { role: 'ADMIN' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Parent Cross-Student Snooping',
    collectionPath: 'students/stu-other',
    operation: 'get',
    actor: { uid: 'parent-1', email: 'p1@example.com', email_verified: true, role: 'PARENT' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'PII Blanket Leak on Users Collection',
    collectionPath: 'users/parent-1',
    operation: 'get',
    actor: { uid: 'gvbm-1', email: 'gvbm@school.edu.vn', email_verified: true, role: 'GVBM' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Field Injection on Violation Record',
    collectionPath: 'violationRecords/vr-shadow',
    operation: 'create',
    actor: { uid: 'gvcn-1', email: 'gvcn@school.edu.vn', email_verified: true, role: 'GVCN' },
    payload: { isAutoExpelled: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID Poisoning with Illegal Characters',
    collectionPath: 'violationRecords/../../../poison',
    operation: 'create',
    actor: { uid: 'gvcn-1', email: 'gvcn@school.edu.vn', email_verified: true, role: 'GVCN' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client Timestamp Spoofing',
    collectionPath: 'violationRecords/vr-spoof-time',
    operation: 'create',
    actor: { uid: 'gvcn-1', email: 'gvcn@school.edu.vn', email_verified: true, role: 'GVCN' },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'GVBM Point Tampering on Violation Codes',
    collectionPath: 'violationCodes/L1-01',
    operation: 'update',
    actor: { uid: 'gvbm-1', email: 'gvbm@school.edu.vn', email_verified: true, role: 'GVBM' },
    payload: { points: 50 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Terminal State Bypass on Cancelled Record',
    collectionPath: 'violationRecords/vr-cancelled',
    operation: 'update',
    actor: { uid: 'gvcn-1', email: 'gvcn@school.edu.vn', email_verified: true, role: 'GVCN' },
    payload: { status: 'VERIFIED' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable Audit Log Deletion Attempt',
    collectionPath: 'auditLogs/log-1',
    operation: 'delete',
    actor: { uid: 'admin-1', email: 'phanthithutrang7@gmail.com', email_verified: true, role: 'ADMIN' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unverified Admin Email Spoof Attack',
    collectionPath: 'systemSettings/default',
    operation: 'update',
    actor: { uid: 'spoof-1', email: 'phanthithutrang7@gmail.com', email_verified: false, role: 'ADMIN' },
    payload: { monthlyBaseScore: 200 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Value Poisoning on Parent Feedback Update',
    collectionPath: 'violationRecords/vr-1',
    operation: 'update',
    actor: { uid: 'parent-1', email: 'p1@example.com', email_verified: true, role: 'PARENT' },
    payload: { parentFeedback: 'x'.repeat(2000) },
    expected: 'PERMISSION_DENIED',
  },
];
