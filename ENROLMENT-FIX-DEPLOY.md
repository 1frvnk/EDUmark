# EduMark course and class assignment fix

This update preserves the current student sidebar/navigation fix and updates the enrolment workflow.

## What changed

- Approved students receive an active `studentEnrollments` record for every matching active course offering.
- Course enrolment is no longer hidden just because a lecturer has not yet been assigned.
- Lecturer-led `classes` are created/updated for each active lecturer assignment attached to the course offering.
- `users/{studentUid}.classIds` and each class document's `studentIds` are synchronised.
- Legacy catalogue records without a `status` field are treated as active unless their legacy active flags explicitly disable them.
- The student **My Classes** page keeps the consistent Student Panel navigation and now displays both enrolled courses and lecturer-led classes.
- Student Approvals reports which courses are missing lecturer assignments.

## Deploy

No Firestore rules change is included in this patch. The current rules already permit an approved student to read only their own `studentEnrollments`, and permit an admin to write enrolment/class records.

From the project root:

```powershell
firebase use edumark-b164b
firebase deploy --only hosting
```

## Sync existing approved students

1. Sign in as administrator.
2. Open **Student Approvals**.
3. Find an already-approved student.
4. Click **Sync Courses / Classes**.
5. If the message lists courses without lecturer assignments, open **Academic Setup → Lecturer Assignments**.
6. Assign a lecturer to each listed active course offering.
7. Return to Student Approvals and click **Sync Courses / Classes** again.
8. Sign in as the student and open **My Classes**. Enrolled courses should appear in the first table. Lecturer-led classes appear in the second table.

## Configuration checks

For each student, verify:

- Their official student record has the correct `programmeId` and `levelId` (these must be Firestore document IDs, not display names or codes).
- A matching course offering exists with the same `programmeId` and `levelId`.
- The course offering is active.
- Its linked academic year and semester exist and are active.
- A lecturer assignment points to the exact course offering document ID (`courseOfferingId`) and has `teacherId` set and `status: "active"`.

## Verification boundary

JavaScript syntax and the packaged files are checked locally. Live Firestore enrolment, security rules, and the actual records in `edumark-b164b` must still be verified in the deployed app. If My Classes shows no course records after a successful sync, check the exact programme/level document IDs and active course offering configuration first.
