import { NextResponse } from "next/server";
import { canManageScope, getSession } from "@/lib/auth";
import { admissionClasses, organizations, scopeMatches } from "@/lib/organization";
import { appendLeaveApplication, appendPromotion, appendSubject, appendTimetable, deleteSubject, deleteTimetable, getAttendance, getLeaveApplications, getStudentRecords, getSubjects, getTimetables, getUsers, upsertAttendance, updateLeaveApplication, updateStudentRecord, updateTimetable } from "@/lib/data";

const days = new Set(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);

function isSchoolManager(user: ReturnType<typeof getSession>): user is NonNullable<ReturnType<typeof getSession>> {
  return Boolean(user && (user.role === "Superadmin" || user.role === "SchoolAdmin"));
}

function validSchool(scope: string) {
  return organizations.some((organization) => organization.key === scope && organization.kind === "school");
}

export async function GET(request: Request) {
  const user = getSession(request);
  if (!user || !["Superadmin", "SchoolAdmin", "InitiativeAdmin", "Teacher"].includes(user.role)) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const kind = new URL(request.url).searchParams.get("kind") ?? "all";
  const scope = user.role === "Superadmin" ? new URL(request.url).searchParams.get("scope") ?? undefined : user.scope;
  if (kind === "subjects") return NextResponse.json({ subjects: await getSubjects(scope) });
  if (kind === "timetable") {
    const timetable = await getTimetables(scope);
    return NextResponse.json({ timetable: user.role === "Teacher" ? timetable.filter((entry) => entry.teacherId === user.userId) : timetable });
  }
  if (kind === "attendance") {
    const [attendance, students] = await Promise.all([getAttendance(scope), getStudentRecords(scope)]);
    const date = new URL(request.url).searchParams.get("date");
    const className = new URL(request.url).searchParams.get("className");
    const section = new URL(request.url).searchParams.get("section");
    return NextResponse.json({
      attendance: attendance.filter((entry) => (!date || entry.date === date) && (!className || entry.className === className) && (section === null || entry.section === section)),
      students: students.filter((student) => student.status === "Active" && (!className || student.classOfAdmission === className) && (section === null || student.section === section)).map(({ studentId, fullName, classOfAdmission, section: studentSection, rollNumber }) => ({ studentId, fullName, classOfAdmission, section: studentSection, rollNumber })),
    });
  }
  if (kind === "leaves") {
    const leaves = await getLeaveApplications(scope);
    return NextResponse.json({ leaves: user.role === "Teacher" ? leaves.filter((leave) => leave.teacherId === user.userId) : leaves });
  }
  if (kind === "students") {
    const students = await getStudentRecords(scope);
    return NextResponse.json({ students: user.role === "Teacher" ? students.map(({ studentId, fullName, classOfAdmission, section, rollNumber }) => ({ studentId, fullName, classOfAdmission, section, rollNumber })) : students });
  }
  const [subjects, allTimetable, leaves, students] = await Promise.all([getSubjects(scope), getTimetables(scope), getLeaveApplications(scope), getStudentRecords(scope)]);
  const timetable = user.role === "Teacher" ? allTimetable.filter((entry) => entry.teacherId === user.userId) : allTimetable;
  const visibleStudents = user.role === "Teacher" ? students.map(({ studentId, fullName, classOfAdmission, section, rollNumber }) => ({ studentId, fullName, classOfAdmission, section, rollNumber })) : students;
  return NextResponse.json({ subjects, timetable, leaves: user.role === "Teacher" ? leaves.filter((leave) => leave.teacherId === user.userId) : leaves, students: visibleStudents });
}

export async function POST(request: Request) {
  const user = getSession(request);
  if (!user) return NextResponse.json({ error: "Sign in is required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const kind = String(body.kind ?? "");
  const scope = user.role === "Superadmin" ? String(body.scope ?? "") : user.scope;

  if (kind === "subject") {
    if (!isSchoolManager(user) || !validSchool(scope) || !canManageScope(user, scope, false)) return NextResponse.json({ error: "Only school administrators can create subjects in their school." }, { status: 403 });
    const className = String(body.className ?? "");
    const subjectName = String(body.subjectName ?? "").trim();
    if (!admissionClasses.includes(className) || !subjectName) return NextResponse.json({ error: "Valid class and subject name are required." }, { status: 400 });
    if ((await getSubjects(scope)).some((subject) => subject.className === className && subject.subjectName.toLowerCase() === subjectName.toLowerCase())) return NextResponse.json({ error: "This subject already exists for the selected class." }, { status: 409 });
    const subjectId = crypto.randomUUID();
    await appendSubject([subjectId, scope, className, subjectName, user.userId, new Date().toISOString()]);
    return NextResponse.json({ ok: true, subjectId });
  }

  if (kind === "timetable") {
    if (!isSchoolManager(user) || !validSchool(scope) || !canManageScope(user, scope, false)) return NextResponse.json({ error: "Only school administrators can create timetables in their school." }, { status: 403 });
    const className = String(body.className ?? "");
    const day = String(body.day ?? "");
    const period = String(body.period ?? "").trim();
    const subject = String(body.subject ?? "").trim();
    if (!admissionClasses.includes(className) || !days.has(day) || !/^[1-9]$|^10$/.test(period) || !subject) return NextResponse.json({ error: "Valid class, day, period (1–10) and subject are required." }, { status: 400 });
    if (!(await getSubjects(scope)).some((item) => item.className === className && item.subjectName === subject)) return NextResponse.json({ error: "Select a subject configured for this class." }, { status: 400 });
    const teacherId = String(body.teacherId ?? "").trim();
    if (teacherId) {
      const teacher = (await getUsers()).find((candidate) => candidate.userId === teacherId && candidate.role === "Teacher" && ["Approved", "Active"].includes(candidate.status) && scopeMatches(candidate.scope, scope));
      if (!teacher) return NextResponse.json({ error: "Select an approved teacher from this school." }, { status: 400 });
    }
    const duplicate = (await getTimetables(scope)).some((entry) => entry.className === className && entry.section === String(body.section ?? "") && entry.day === day && entry.period === period);
    if (duplicate) return NextResponse.json({ error: "That class, section, day and period already has a timetable entry." }, { status: 409 });
    const timetableId = crypto.randomUUID();
    await appendTimetable([timetableId, scope, className, String(body.section ?? ""), day, period, subject, teacherId, user.userId, new Date().toISOString()]);
    return NextResponse.json({ ok: true, timetableId });
  }

  if (kind === "attendance") {
    if (!(user.role === "Teacher" || isSchoolManager(user)) || !validSchool(scope) || (user.role !== "Teacher" && !canManageScope(user, scope, false))) return NextResponse.json({ error: "Only school teachers and administrators can record attendance in their school." }, { status: 403 });
    const className = String(body.className ?? "");
    const section = String(body.section ?? "");
    const date = String(body.date ?? "");
    const records = Array.isArray(body.records) ? body.records as Array<{ studentId?: unknown; status?: unknown }> : [];
    const parsedDate = new Date(`${date}T00:00:00.000Z`);
    if (!admissionClasses.includes(className) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date || date > new Date().toISOString().slice(0, 10) || records.length === 0 || records.length > 200) return NextResponse.json({ error: "Class, non-future attendance date, and 1–200 attendance records are required." }, { status: 400 });
    const students = await getStudentRecords(scope);
    const byId = new Map(students.filter((student) => student.status === "Active" && student.classOfAdmission === className && student.section === section).map((student) => [student.studentId, student]));
    const validStatuses = new Set(["Present", "Absent", "Late", "Excused"]);
    if (new Set(records.map((item) => String(item.studentId ?? ""))).size !== records.length) return NextResponse.json({ error: "Attendance contains duplicate student records." }, { status: 400 });
    for (const item of records) {
      const studentId = String(item.studentId ?? "");
      if (!byId.has(studentId) || !validStatuses.has(String(item.status ?? ""))) return NextResponse.json({ error: "Attendance includes a student outside the selected class or an invalid status." }, { status: 400 });
    }
    for (const item of records) {
      const student = byId.get(String(item.studentId));
      if (!student) continue;
      await upsertAttendance([crypto.randomUUID(), student.studentId, student.applicationId, student.school, student.classOfAdmission, student.section, date, String(item.status), user.userId, new Date().toISOString()]);
    }
    return NextResponse.json({ ok: true, count: records.length });
  }

  if (kind === "leave") {
    if (user.role !== "Teacher" || !scope) return NextResponse.json({ error: "Only teachers can submit leave applications." }, { status: 403 });
    const fromDate = String(body.fromDate ?? "");
    const toDate = String(body.toDate ?? "");
    const reason = String(body.reason ?? "").trim();
    if (!fromDate || !toDate || !reason) return NextResponse.json({ error: "Leave dates and reason are required." }, { status: 400 });
    const leaveId = crypto.randomUUID();
    await appendLeaveApplication([leaveId, user.userId, scope, fromDate, toDate, reason, "Pending", "", new Date().toISOString()]);
    return NextResponse.json({ ok: true, leaveId });
  }

  if (kind === "leave-decision") {
    if (!isSchoolManager(user)) return NextResponse.json({ error: "Only school administrators can decide leave applications." }, { status: 403 });
    const leaveId = String(body.leaveId ?? "");
    const status = String(body.status ?? "");
    if (!leaveId || !["Approved", "Rejected"].includes(status)) return NextResponse.json({ error: "Leave ID and valid decision are required." }, { status: 400 });
    const leaves = await getLeaveApplications(scope);
    const leave = leaves.find((item) => item.leaveId === leaveId);
    if (!leave || !canManageScope(user, leave.scope, false)) return NextResponse.json({ error: "Leave application not found." }, { status: 404 });
    await updateLeaveApplication(leaveId, { status, decidedBy: user.userId });
    return NextResponse.json({ ok: true });
  }

  if (kind === "promotion") {
    if (!canManageScope(user, scope)) return NextResponse.json({ error: "You cannot manage this school." }, { status: 403 });
    const studentId = String(body.studentId ?? "");
    const toClass = String(body.toClass ?? "");
    const students = await getStudentRecords(scope);
    const student = students.find((item) => item.studentId === studentId);
    if (!student || !admissionClasses.includes(toClass)) return NextResponse.json({ error: "Student and valid destination class are required." }, { status: 400 });
    const action = String(body.action ?? "Promote");
    await appendPromotion([crypto.randomUUID(), studentId, student.school, student.classOfAdmission, toClass, String(body.fromYear ?? new Date().getFullYear()), String(body.toYear ?? new Date().getFullYear() + 1), action, user.userId, new Date().toISOString()]);
    await updateStudentRecord(studentId, { classOfAdmission: toClass });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported operation." }, { status: 400 });
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!user || !isSchoolManager(user)) return NextResponse.json({ error: "Only school administrators can update academic records." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const scope = user.role === "Superadmin" ? String(body.scope ?? "") : user.scope;
  if (!scope || !canManageScope(user, scope, false)) return NextResponse.json({ error: "You cannot manage this school." }, { status: 403 });
  if (!validSchool(scope)) return NextResponse.json({ error: "A valid school is required." }, { status: 400 });
  const kind = String(body.kind ?? "");
  const id = String(body.id ?? "");
  if (!id) return NextResponse.json({ error: "Record ID is required." }, { status: 400 });
  if (kind === "timetable") {
    const current = (await getTimetables(scope)).find((entry) => entry.timetableId === id);
    if (!current) return NextResponse.json({ error: "Timetable entry not found." }, { status: 404 });
    const fields = ["className", "section", "day", "period", "subject", "teacherId"];
    const changes = Object.fromEntries(fields.filter((field) => body[field] !== undefined).map((field) => [field, String(body[field])])) as Record<string, string>;
    const updated = { ...current, ...changes };
    if (!admissionClasses.includes(updated.className) || !days.has(updated.day) || !/^[1-9]$|^10$/.test(updated.period) || !updated.subject) return NextResponse.json({ error: "Class, day, period (1–10) and subject are required." }, { status: 400 });
    if (!(await getSubjects(scope)).some((subject) => subject.className === updated.className && subject.subjectName === updated.subject)) return NextResponse.json({ error: "Select a subject configured for this class." }, { status: 400 });
    const duplicate = (await getTimetables(scope)).some((entry) => entry.timetableId !== id && entry.className === updated.className && entry.section === updated.section && entry.day === updated.day && entry.period === updated.period);
    if (duplicate) return NextResponse.json({ error: "That class, section, day and period already has a timetable entry." }, { status: 409 });
    if (changes.teacherId) {
      const teacher = (await getUsers()).find((candidate) => candidate.userId === changes.teacherId && candidate.role === "Teacher" && ["Approved", "Active"].includes(candidate.status) && scopeMatches(candidate.scope, scope));
      if (!teacher) return NextResponse.json({ error: "Select an approved teacher from this school." }, { status: 400 });
    }
    await updateTimetable(id, changes);
    return NextResponse.json({ ok: true });
  }
  if (kind === "subject") {
    const subject = (await getSubjects(scope)).find((entry) => entry.subjectId === id);
    if (!subject) return NextResponse.json({ error: "Subject not found." }, { status: 404 });
    if ((await getTimetables(scope)).some((entry) => entry.className === subject.className && entry.subject === subject.subjectName)) return NextResponse.json({ error: "Remove timetable references to this subject before deleting it." }, { status: 409 });
    await deleteSubject(id);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unsupported operation." }, { status: 400 });
}

export async function DELETE(request: Request) {
  const user = getSession(request);
  if (!user || !isSchoolManager(user)) return NextResponse.json({ error: "Only school administrators can delete academic records." }, { status: 403 });
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") ?? "";
  const id = url.searchParams.get("id") ?? "";
  const scope = user.role === "Superadmin" ? url.searchParams.get("scope") ?? "" : user.scope;
  if (!id || !validSchool(scope) || !canManageScope(user, scope, false)) return NextResponse.json({ error: "Record ID and authorized school are required." }, { status: 400 });
  if (kind === "timetable") {
    if (!(await getTimetables(scope)).some((entry) => entry.timetableId === id)) return NextResponse.json({ error: "Timetable entry not found." }, { status: 404 });
    await deleteTimetable(id);
    return NextResponse.json({ ok: true });
  }
  if (kind === "subject") {
    const subject = (await getSubjects(scope)).find((entry) => entry.subjectId === id);
    if (!subject) return NextResponse.json({ error: "Subject not found." }, { status: 404 });
    if ((await getTimetables(scope)).some((entry) => entry.className === subject.className && entry.subject === subject.subjectName)) return NextResponse.json({ error: "Remove timetable references to this subject before deleting it." }, { status: 409 });
    await deleteSubject(id);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unsupported operation." }, { status: 400 });
}
