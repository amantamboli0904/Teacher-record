# TeacherDesk Security Specification

## 1. Data Invariants
- Every document lives strictly inside `/teachers/{teacherId}` and may only be read, listed, created, updated, or deleted when `request.auth.uid == teacherId` and `request.auth.token.email_verified == true`.
- `teacherId` and `createdAt` are immutable after creation; `updatedAt` must always equal `request.time`.
- A student or exam cannot be created unless its referenced `classId` already exists under the same teacher.
- A mark entry cannot be created unless its referenced `examId`, `studentId`, and `classId` already exist under the same teacher.
- Every string, list, and map field enforces strict size bounds to prevent storage abuse.
- No shadow/unexpected fields are permitted on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly(...)`).
- Only validated document IDs matching `^[a-zA-Z0-9_\-]+$` (length `<= 128`) are accepted.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. **Cross-Teacher Read:** Teacher B attempts `get /teachers/{teacherA}/students/{id}`.
2. **Cross-Teacher List:** Teacher B attempts `list /teachers/{teacherA}/students`.
3. **Unverified Email Spoof:** Authenticated user with `email_verified: false` writes `/teachers/{uid}`.
4. **Shadow Field Injection:** Create `/teachers/{uid}` with extra field `isAdmin: true`.
5. **Identity Spoofing:** Create `/teachers/{uid}/classes/{id}` with `teacherId: "other-uid"`.
6. **Immutable Field Tamper:** Update `/teachers/{uid}/students/{id}` changing `teacherId` or `createdAt`.
7. **Forged Timestamp:** Create `/teachers/{uid}/classes/{id}` with client-supplied past `createdAt`.
8. **Orphan Student:** Create `/teachers/{uid}/students/{id}` referencing non-existent `classId: "ghost"`.
9. **Orphan Mark:** Create `/teachers/{uid}/marks/{id}` referencing non-existent `examId: "ghost"`.
10. **ID Poisoning:** Create `/teachers/{uid}/classes/bad$id!with*symbols`.
11. **Array Flood:** Create `/teachers/{uid}/classes/{id}` with `subjects` list length `> 30`.
12. **Value Poisoning on Update:** Update `/teachers/{uid}/settings/grading` setting `passingPercentage: 999` or string.
