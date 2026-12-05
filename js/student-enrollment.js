import {
  collection, getDocs, query, where, doc, getDoc,
  serverTimestamp, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const clean = value => String(value ?? "").trim();

// Current records use status: "active". Older records may use active/isActive
// booleans or may have no status field at all.
function isActiveRecord(data = {}) {
  const status = clean(data.status).toLowerCase();
  if (status) return ["active", "enabled", "current"].includes(status);
  if (data.active === false || data.isActive === false) return false;
  return true;
}

function belongsToInstitution(record, institutionId) {
  const recordInstitution = clean(record.institutionId);
  return !recordInstitution || !institutionId || recordInstitution === institutionId;
}

/**
 * Synchronise an approved student's active course offerings into
 * studentEnrollments, classes, and users/{uid}.classIds.
 * Courses are enrolled even when no lecturer is assigned yet; those courses
 * remain visible in My Classes with an "Awaiting lecturer assignment" status.
 */
export async function syncStudentCourseEnrollments(db, studentUid) {
  if (!studentUid) throw new Error("A student account ID is required for enrolment.");

  const userRef = doc(db, "users", studentUid);
  const userSnap = await getDoc(userRef);
  if (!userSnap.exists()) throw new Error("Student profile was not found.");

  const student = userSnap.data();
  if (student.role !== "student") throw new Error("Only student accounts can be enrolled.");
  if (student.accountStatus !== "approved") throw new Error("Approve the student account before assigning courses.");
  if (!student.programmeId || !student.levelId) {
    throw new Error("The student's official record needs a programme and level. Correct the record under Admin → Official Student Records, then sync again.");
  }

  const institutionId = clean(student.institutionId) || "default";
  const [offeringsSnap, assignmentsSnap, coursesSnap, yearsSnap, semestersSnap, classesSnap, enrollmentsSnap] = await Promise.all([
    getDocs(collection(db, "courseOfferings")),
    getDocs(collection(db, "courseAssignments")),
    getDocs(collection(db, "courses")),
    getDocs(collection(db, "academicYears")),
    getDocs(collection(db, "semesters")),
    getDocs(collection(db, "classes")),
    getDocs(query(collection(db, "studentEnrollments"), where("studentUid", "==", studentUid)))
  ]);

  const courses = new Map(coursesSnap.docs.map(item => [item.id, item.data()]));
  const years = new Map(yearsSnap.docs.map(item => [item.id, item.data()]));
  const semesters = new Map(semestersSnap.docs.map(item => [item.id, item.data()]));
  const assignments = assignmentsSnap.docs.map(item => ({ id: item.id, ...item.data() }));
  const classes = classesSnap.docs.map(item => ({ id: item.id, ...item.data() }));
  const oldEnrollments = enrollmentsSnap.docs.map(item => ({ id: item.id, ...item.data() }));

  const matchingProgrammeLevel = offeringsSnap.docs
    .map(item => ({ id: item.id, ...item.data() }))
    .filter(offering =>
      clean(offering.programmeId) === clean(student.programmeId) &&
      clean(offering.levelId) === clean(student.levelId) &&
      belongsToInstitution(offering, institutionId)
    );

  const offerings = matchingProgrammeLevel.filter(offering => {
    if (!isActiveRecord(offering)) return false;
    const year = years.get(offering.academicYearId);
    const semester = semesters.get(offering.semesterId);
    if (!year || !semester) return false;
    if (!isActiveRecord(year) || !isActiveRecord(semester)) return false;
    if (clean(semester.academicYearId) && clean(semester.academicYearId) !== clean(offering.academicYearId)) return false;
    return belongsToInstitution(year, institutionId) && belongsToInstitution(semester, institutionId);
  });

  if (!offerings.length) {
    const reason = matchingProgrammeLevel.length
      ? "Matching offerings exist, but none has an active course offering, academic year and semester. Check their status and make sure each semester belongs to the selected academic year."
      : `No course offerings match programme ID "${student.programmeId}" and level ID "${student.levelId}". Create/activate the offerings under Admin → Course Offerings using these exact programme and level records.`;
    throw new Error(reason);
  }

  const activeAssignments = assignments.filter(assignment =>
    isActiveRecord(assignment) &&
    clean(assignment.teacherId || assignment.lecturerId) &&
    belongsToInstitution(assignment, institutionId)
  );

  const classById = new Map(classes.map(item => [item.id, item]));
  const desiredClassIds = new Set();
  const desiredOfferingIds = new Set(offerings.map(item => item.id));
  // Keep existing manually-managed classes only when their class document exists.
  const studentClassIds = new Set(
    (Array.isArray(student.classIds) ? student.classIds : []).filter(id => {
      const existing = classById.get(id);
      return Boolean(existing && !existing.courseOfferingId && !existing.offeringId);
    })
  );

  const batch = writeBatch(db);
  let operationCount = 0;
  let unassignedOfferingCount = 0;
  const unassignedCourses = [];

  for (const offering of offerings) {
    const course = courses.get(offering.courseId) || {};
    const courseCode = clean(course.code || course.courseCode || offering.courseCode);
    const courseName = clean(course.title || course.name || course.courseName || offering.courseName) || "Course";

    const offeringAssignments = activeAssignments.filter(assignment =>
      clean(assignment.courseOfferingId || assignment.offeringId) === offering.id
    );
    const teacherIds = [...new Set(offeringAssignments
      .map(assignment => clean(assignment.teacherId || assignment.lecturerId))
      .filter(Boolean))];
    const matchingClassIds = [];

    if (!teacherIds.length) {
      unassignedOfferingCount++;
      unassignedCourses.push(courseCode ? `${courseCode} – ${courseName}` : courseName);
    }

    for (const teacherId of teacherIds) {
      let classItem = classes.find(item =>
        clean(item.courseOfferingId || item.offeringId) === offering.id &&
        clean(item.teacherId || item.lecturerId) === teacherId
      );

      if (!classItem) {
        const classRef = doc(collection(db, "classes"));
        classItem = {
          id: classRef.id,
          _ref: classRef,
          courseOfferingId: offering.id,
          courseId: offering.courseId,
          courseCode,
          className: courseName,
          programmeId: offering.programmeId,
          levelId: offering.levelId,
          academicYearId: offering.academicYearId,
          semesterId: offering.semesterId,
          teacherId,
          studentIds: [],
          status: "active",
          institutionId,
          createdAt: serverTimestamp()
        };
        classes.push(classItem);
        classById.set(classItem.id, classItem);
      }

      const classRef = classItem._ref || doc(db, "classes", classItem.id);
      const studentIds = [...new Set([
        ...(Array.isArray(classItem.studentIds) ? classItem.studentIds : []),
        studentUid
      ])];
      const { id: ignoredId, _ref: ignoredRef, ...classData } = classItem;
      batch.set(classRef, {
        ...classData,
        courseOfferingId: offering.id,
        courseId: offering.courseId,
        courseCode,
        className: courseName,
        programmeId: offering.programmeId,
        levelId: offering.levelId,
        academicYearId: offering.academicYearId,
        semesterId: offering.semesterId,
        teacherId,
        studentIds,
        institutionId,
        status: "active",
        updatedAt: serverTimestamp()
      }, { merge: true });
      operationCount++;
      desiredClassIds.add(classItem.id);
      studentClassIds.add(classItem.id);
      matchingClassIds.push(classItem.id);
      classItem.studentIds = studentIds;
    }

    const enrollmentRef = doc(db, "studentEnrollments", `${studentUid}_${offering.id}`);
    batch.set(enrollmentRef, {
      studentUid,
      studentId: student.studentId || "",
      courseOfferingId: offering.id,
      courseId: offering.courseId,
      courseCode,
      courseName,
      programmeId: offering.programmeId,
      levelId: offering.levelId,
      academicYearId: offering.academicYearId,
      semesterId: offering.semesterId,
      teacherIds,
      classIds: matchingClassIds,
      assignmentStatus: teacherIds.length ? "assigned" : "unassigned",
      status: "active",
      enrolledAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }, { merge: true });
    operationCount++;
  }

  // Mark obsolete offering enrolments inactive and remove the student from
  // old generated classes that are no longer part of the active programme.
  for (const enrollment of oldEnrollments) {
    if (!desiredOfferingIds.has(enrollment.courseOfferingId)) {
      batch.set(doc(db, "studentEnrollments", enrollment.id), {
        status: "inactive",
        updatedAt: serverTimestamp()
      }, { merge: true });
      operationCount++;
    }

    for (const classId of (Array.isArray(enrollment.classIds) ? enrollment.classIds : [])) {
      if (desiredClassIds.has(classId)) continue;
      const oldClass = classById.get(classId);
      if (!oldClass) continue;
      batch.set(doc(db, "classes", classId), {
        studentIds: (Array.isArray(oldClass.studentIds) ? oldClass.studentIds : []).filter(id => id !== studentUid),
        updatedAt: serverTimestamp()
      }, { merge: true });
      operationCount++;
    }
  }

  batch.set(userRef, {
    classIds: [...studentClassIds],
    enrollmentSyncedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  }, { merge: true });
  operationCount++;

  if (operationCount > 450) {
    throw new Error(`This enrolment requires ${operationCount} writes, exceeding the safe batch limit. Reduce the number of active offerings and sync again.`);
  }

  await batch.commit();

  return {
    enrollmentCount: offerings.length,
    classCount: desiredClassIds.size,
    unassignedOfferingCount,
    unassignedCourses,
    programmeId: student.programmeId,
    levelId: student.levelId
  };
}
