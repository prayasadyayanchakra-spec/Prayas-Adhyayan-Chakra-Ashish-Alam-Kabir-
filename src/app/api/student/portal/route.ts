import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { feeClassName, isStreamFeeClass, scopeMatches } from "@/lib/organization";
import { getApplications, getApplicationDetails, getExams, getFeatureFlags, getPayments, getStudentRecords, getTimetables } from "@/lib/data";

function daysLate(dueDate: string, today: Date) {
  const due = new Date(`${dueDate}T23:59:59`);
  return today > due ? Math.floor((today.getTime() - due.getTime()) / 86400000) : 0;
}

export async function GET(request: Request) {
  const user = getSession(request);
  if (!user || user.role !== "Student") return NextResponse.json({ error: "Student access required." }, { status: 403 });
  const record = (await getStudentRecords()).find((student) => student.userId === user.userId || student.studentId === user.emailOrPhone);
  if (!record) return NextResponse.json({ error: "Student record is not available yet." }, { status: 404 });
  const [payments, featureFlags, application, details, timetable, exams] = await Promise.all([getPayments(record.school), getFeatureFlags(record.school), getApplications().then((applications) => applications.find((item) => item.applicationId === record.applicationId) ?? {}), getApplicationDetails(record.applicationId), getTimetables(record.school), getExams(record.school)]);
  const today = new Date();
  const monthDueDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-10`;
  const yearlyDueDate = `${today.getFullYear()}-04-30`;
  const isPaid = (type: string, dueDate: string) => payments.some((payment) => payment.studentId === record.studentId && payment.type === type && payment.status === "Approved" && payment.dueDate === dueDate);
  const fee = (type: string, dueDate: string, amount: string) => {
    const paid = isPaid(type, dueDate);
    const fine = paid ? 0 : daysLate(dueDate, today) * 5;
    return { type, amount: Number(amount) || 0, dueDate, fine, totalDue: (Number(amount) || 0) + fine, status: paid ? "Paid" : "Due" };
  };
  const features = Object.fromEntries(["marksheet", "admitCard"].map((key) => [key, featureFlags.some((flag) => flag.featureKey === key && flag.enabled === "true" && scopeMatches(flag.scope, record.school))]));
  const streamFee = isStreamFeeClass(feeClassName(record.classOfAdmission, record.stream));
  const fees = streamFee ? [fee("Yearly", yearlyDueDate, record.yearlyFee), fee("Installment 1", "", record.installment1), fee("Installment 2", "", record.installment2), fee("Installment 3", "", record.installment3)] : [fee("Monthly", monthDueDate, record.monthlyFee), fee("Yearly", yearlyDueDate, record.yearlyFee)];
  const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return NextResponse.json({
    student: { ...application, ...(details ?? {}), ...record },
    fees,
    payments: payments.filter((payment) => payment.studentId === record.studentId),
    timetable: timetable.filter((entry) => entry.className === record.classOfAdmission && (!entry.section || entry.section === record.section)).sort((a, b) => weekdays.indexOf(a.day) - weekdays.indexOf(b.day) || Number(a.period) - Number(b.period)),
    exams: exams.filter((exam) => exam.className === record.classOfAdmission).sort((a, b) => a.examDate.localeCompare(b.examDate)),
    features,
  });
}
