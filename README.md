# EduMark – Student Attendance Management System

## Folder Structure

```text
edumark/
├── index.html
├── firebase.json
├── firestore.rules
├── css/
│   └── style.css
├── js/
│   ├── firebase-config.js
│   └── auth.js
└── pages/
    ├── admin/
    │   ├── dashboard.html
    │   ├── students.html
    │   ├── student-records.html
    │   ├── student-approvals.html
    │   ├── teachers.html
    │   ├── programmes.html
    │   ├── levels.html
    │   ├── academic-years.html
    │   ├── courses.html
    │   ├── course-offerings.html
    │   ├── course-assignments.html
    │   ├── classes.html
    │   └── reports.html
    ├── teacher/
    │   ├── dashboard.html
    │   ├── generate-qr.html
    │   ├── live-attendance.html
    │   └── my-classes.html
    └── student/
        ├── dashboard.html
        ├── register.html
        ├── scan.html
        ├── attendance.html
        └── my-classes.html
```

All dashboard navigation uses page-relative links within each role folder. The teacher dashboard, sidebar, and class-management page share the same teacher navigation destinations; the admin pages share one consistent navigation list.

---

## Setup and deployment

This source package is already configured for the existing Firebase project `edumark-b164b` in `.firebaserc` and `js/firebase-config.js`. Do not run `firebase init` unless you intentionally want to replace the existing Hosting/Firestore configuration.

### 1. Requirements
- Node.js (for Firebase CLI tooling)
- Firebase CLI: `npm install -g firebase-tools`
- Access to the Firebase project `edumark-b164b`

### 2. Confirm Firebase configuration
Check that `js/firebase-config.js` points to `edumark-b164b` and `.firebaserc` has:

```json
{
  "projects": {
    "default": "edumark-b164b"
  }
}
```

### 3. Sign in and select the project

```bash
firebase login
firebase use edumark-b164b
firebase projects:list
```

Before deployment, confirm that `edumark-b164b` is the intended project.

### 4. Deploy rules and hosting

```bash
firebase deploy --only firestore,hosting
```

To deploy only the rules first:

```bash
firebase deploy --only firestore
```

### 5. First administrator

The app expects an existing Firestore document at `users/{AUTH_UID}` with at least:
- `name` (string)
- `email` (string)
- `role` (string: `admin`)

Create the Firebase Authentication user in the Firebase Console, copy its UID, and create the matching Firestore profile. Never expose admin creation privileges in public registration.

### 6. Configure academic data

Create programmes and levels with `institutionId: "default"`. Every level must include the parent `programmeId`. Then configure active academic years, semesters, courses, course offerings and active lecturer assignments before testing automatic enrolment.

---

## Tech Stack

| Layer | Tool |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JS (ES Modules) |
| Auth | Firebase Authentication |
| Database | Cloud Firestore |
| QR Generate | qrcode.js (CDN) |
| QR Scan | html5-qrcode (CDN) |
| Export PDF | jsPDF (CDN) |
| Export Excel | SheetJS / xlsx (CDN) |
| Hosting | Firebase Hosting |

## Automatic student course enrolment

During registration, students select their programme and level. These selections are saved with the registration application for administrator review. The administrator verifies the details against the official `studentRecords` entry; the official record remains authoritative for the student profile and automatic enrolment. Administrators can correct programme or level details from **Official Student Records**.

When an administrator approves a student account, `js/student-enrollment.js` synchronises the student's active course offerings using the student's programme and level, active academic year, and active semester. Active lecturer assignments are connected to the student through generated class records, preserving the existing QR-session and attendance workflow. Enrolment records are stored in `studentEnrollments`. If an official programme or level is corrected, the linked approved account is updated and its enrolments are synchronised again.

For automatic enrolment to populate a course, the administrator must have created an active course offering for the student's programme and level, activated its academic year and semester, and assigned the lecturer(s). Sessions are created by lecturers from their assigned classes; students become eligible for those sessions through their generated class membership.

The Firestore rules allow students to submit a registration application only for their own authenticated UID, expose only programme and level catalogue reads on the registration screen, and restrict official student records and enrolment management to administrators. Students can read their own enrolment records. Deploy the updated `firestore.rules` to the Firebase project before testing registration or attendance.
