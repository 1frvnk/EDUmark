# EduMark release test checklist

Run these tests in a Firebase test project or Emulator Suite before using the application with real student data.

## Admin setup
- [ ] Sign in with an admin account.
- [ ] Create a programme and programme-specific levels (`institutionId: default`).
- [ ] Create an academic year and semester; set both to `active`.
- [ ] Create courses and course offerings for a programme/level/year/semester combination.
- [ ] Create lecturer accounts and active course assignments.
- [ ] Import or create official student records with `accountClaimed: false`.

## Registration and approval
- [ ] Open Create Account while signed out.
- [ ] Confirm programme options load.
- [ ] Select a programme and confirm only levels for that programme appear.
- [ ] Submit a student application using a test email and an official Student ID.
- [ ] Confirm the application appears in Admin → Student Approvals.
- [ ] Confirm approval fails with a clear message if the official record is missing or already claimed.
- [ ] Approve a valid application.
- [ ] Confirm the official record becomes claimed and a user profile is created with `accountStatus: approved`.
- [ ] Confirm course offerings, class membership, and `classIds` are synchronised.
- [ ] Confirm the approved student can log in.
- [ ] Confirm pending/rejected/suspended accounts cannot access student data or create attendance.

## Lecturer and attendance
- [ ] Sign in as a lecturer and confirm only assigned classes appear.
- [ ] Start a session for an assigned class.
- [ ] Confirm the generated QR URL points to the deployed site, not localhost or 127.0.0.1.
- [ ] Scan the QR code as an enrolled student.
- [ ] Confirm a record appears at `attendance/{sessionId}_{studentUid}` with `studentId`, `studentName`, `studentNumber`, `sessionId`, `classId`, and `checkedInAt`.
- [ ] Confirm a second scan cannot create a duplicate attendance record.
- [ ] Confirm a student outside the class cannot check in.
- [ ] Confirm a closed session rejects new check-ins.
- [ ] Confirm the lecturer sees the live attendee count and student details.
- [ ] Confirm the student sees their own attendance history.

## Security checks
- [ ] Student A cannot read Student B's profile or attendance.
- [ ] Student A cannot read sessions/classes they are not enrolled in.
- [ ] A lecturer cannot read or update another lecturer's classes/sessions.
- [ ] A lecturer cannot read private student user documents.
- [ ] A student cannot create or modify user profiles, official records, course offerings, classes, or enrolment records.
- [ ] Attendance records cannot be updated or deleted from the client.

## Known test limitations
This source package was checked for JavaScript syntax and local file references. It has not been run against the live Firebase project from this environment. Complete this checklist in a non-production Firebase project or with the Firebase Emulator Suite before production use.
