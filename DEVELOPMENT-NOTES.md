# EduMark development update – 4 December 2026

## Fixes included in this package
- Student registration retains programme and level selection.
- Registration levels are filtered by the selected programme.
- Registration options are loaded from the `programmes` and `levels` collections for institution `default`.
- Registration applications store the selected programme and level for administrator review.
- Student approval verifies the application against the official `studentRecords` document, creates the approved user profile, claims the official record, and then runs course/class enrolment synchronisation.
- The approvals screen avoids displaying the same person twice after a registration application has become a user profile.
- Editing a claimed official student record updates its linked profile and re-syncs course enrolments for approved students.
- Teacher live attendance reads student display name and student number from the attendance record instead of reading private student account documents.
- Firestore rules restrict student reads to enrolled classes/sessions and teacher reads to assigned classes/sessions; pending/suspended student accounts are denied protected student access; attendance records are immutable after creation.
- Firestore attendance rules verify the session is active, the class matches the session, the student is enrolled, the attendance document ID is unique per session/student, and the timestamp is server-generated.

## Deployment
From the project root:

```bash
firebase use edumark-b164b
firebase deploy --only firestore,hosting
```

If you prefer to deploy separately:

```bash
firebase deploy --only firestore
firebase deploy --only hosting
```

## Required live Firebase checks
1. Confirm the Firebase project selected is `edumark-b164b` before deploying.
2. Confirm the admin account already has a `users/{uid}` document with `role: "admin"`.
3. Add programmes and levels with `institutionId: "default"`; every level must include its parent `programmeId`.
4. Deploy both the Firestore rules and composite indexes with `firebase deploy --only firestore`.
5. Add official student records to `studentRecords/{studentId}` with `studentId`, `fullName`, `email`, `programmeId`, `levelId`, `institutionId: "default"`, and `accountClaimed: false`.
6. Ensure course offerings use matching `programmeId`, `levelId`, `academicYearId`, and `semesterId`, and that the academic year and semester have `status: "active"`.
7. Ensure lecturer assignments use `status: "active"` and the matching `courseOfferingId` and `teacherId`.
8. Register a test student, approve the application, and confirm the profile has `accountStatus: "approved"` and course/class IDs.
9. Start a lecturer session, scan the QR code with the test student, and confirm a record is created at `attendance/{sessionId}_{studentUid}`.
10. Verify the lecturer sees the attendance row and the student sees their own attendance history.

## Important limitations
- This package has been statically checked; it has not been connected to or tested against the live Firebase project from this environment.
- Firestore rules cannot be proven correct without deploying them to a Firebase Emulator or the target project and running role-based integration tests.
- Existing attendance documents created before this update do not contain `studentName` and `studentNumber`; they will display `Unknown Student` / `Not available` in the teacher monitor. New check-ins include these fields.
- A registration that fails before its application is saved now attempts to delete the just-created Auth account. An application later rejected by an administrator still leaves its Auth user in place; securely deleting that account requires an Admin SDK/Cloud Function workflow.
- Editing the email field on an already-claimed student record updates Firestore profile data but does not change the Firebase Authentication sign-in email. A secure Admin SDK/Cloud Function is required to change another user’s Auth email; do not treat the profile email edit as an Auth email change.
