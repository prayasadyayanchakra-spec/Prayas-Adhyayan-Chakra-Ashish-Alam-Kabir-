import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { appendExam, getExams, getMarks, getStudentRecords, getSubjects, upsertMark } from "@/lib/data";
import { admissionClasses, organizations, scopeMatches } from "@/lib/organization";

function canManage(user: NonNullable<ReturnType<typeof getSession>>, scope: string) {
  return organizations.some((item) => item.key === scope && item.kind === "school") && (user.role === "Superadmin" || (user.role === "SchoolAdmin" && scopeMatches(user.scope, scope)));
}

function validDate(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function GET(request: Request) {
  const user = getSession(request);
  if (!user || !["Superadmin", "SchoolAdmin"].includes(user.role)) return NextResponse.json({ error: "School administrator access required." }, { status: 403 });
  const query = new URL(request.url).searchParams;
  const scope = user.role === "Superadmin" ? query.get("scope") ?? "" : user.scope;
  if (scope && !canManage(user, scope)) return NextResponse.json({ error: "You cannot access exams for this school." }, { status: 403 });
  const [exams, marks, students, subjects] = await Promise.all([getExams(scope || undefined), getMarks(), getStudentRecords(scope || undefined), getSubjects(scope || undefined)]);
  const visibleExamIds = new Set(exams.map((exam) => exam.examId));
  return NextResponse.json({ exams, marks: marks.filter((mark) => visibleExamIds.has(mark.examId)), students, subjects });
}

export async function POST(request: Request) {
  const user = getSession(request);
  if (!user || !["Superadmin", "SchoolAdmin"].includes(user.role)) return NextResponse.json({ error: "School administrator access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const scope = user.role === "Superadmin" ? String(body.scope ?? "") : user.scope;
  if (!canManage(user, scope)) return NextResponse.json({ error: "You cannot manage exams for this school." }, { status: 403 });
  const action = String(body.action ?? "exam");
  if (action === "mark") {
    const examId = String(body.examId ?? "");
    const studentId = String(body.studentId ?? "");
    const subject = String(body.subject ?? "").trim();
    const maxMarks = Number(body.maxMarks);
    const marksObtained = Number(body.marksObtained);
    const exam = (await getExams(scope)).find((item) => item.examId === examId);
    const student = (await getStudentRecords(scope)).find((item) => item.studentId === studentId);
    const subjectExists = (await getSubjects(scope)).some((item) => item.className === student?.classOfAdmission && item.subjectName === subject);
    if (!exam || !student || student.classOfAdmission !== exam.className || !subjectExists || !Number.isFinite(maxMarks) || maxMarks <= 0 || !Number.isFinite(marksObtained) || marksObtained < 0 || marksObtained > maxMarks) return NextResponse.json({ error: "Exam, student, class subject, and valid marks are required." }, { status: 400 });
    await upsertMark([crypto.randomUUID(), examId, studentId, subject, maxMarks.toFixed(2), marksObtained.toFixed(2), String(body.remarks ?? "").trim(), user.userId, new Date().toISOString()]);
    return NextResponse.json({ ok: true });
  }
  const className = String(body.className ?? "");
  const title = String(body.title ?? "").trim();
  const academicYear = String(body.academicYear ?? "").trim();
  const term = String(body.term ?? "").trim();
  const examDate = String(body.examDate ?? "");
  if (!admissionClasses.includes(className) || !title || !academicYear || !validDate(examDate)) return NextResponse.json({ error: "Class, title, academic year and valid exam date are required." }, { status: 400 });
  const examId = crypto.randomUUID();
  await appendExam([examId, scope, className, title, academicYear, term, examDate, user.userId, new Date().toISOString()]);
  return NextResponse.json({ ok: true, examId });
}
